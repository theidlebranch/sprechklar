import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { expect, test, vi } from "vitest";
import { OPENROUTER_BASE_URL } from "../lib/settings/model-options";
import { usingDatabase } from "./db/client";
import { startPractice, submitTurn } from "./conversation/store";
import { modelUsage, profiles, sessions } from "./db/schema";
import { getMetrics, recordUsage } from "./metrics";

vi.mock("varlock/env", () => ({ ENV: process.env }));
vi.mock("./access", () => ({ resolveLearnerId: () => learner }));
const learner = randomUUID();

test.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("aggregates retries for the signed-in learner only", async () => {
  const other = randomUUID();
  const usage = { prompt_tokens: 40, completion_tokens: 3, prompt_cache_hit_tokens: 10,
    cost: 0.00000032, completion_tokens_details: { reasoning_tokens: 2 } };
  const requestId = randomUUID();
  try {
    const save = recordUsage(learner, OPENROUTER_BASE_URL, "example/model", "goals", { requestId });
    const details = { attempt: 1, durationMs: 456, servedModel: "example/version" };
    await save(usage, details);
    await save(usage, details);
    await save(usage, { ...details, attempt: 2 });
    await recordUsage(other, OPENROUTER_BASE_URL, "example/model", "goals", { requestId })(usage, details);
    const events = await usingDatabase(db => db.select().from(modelUsage).where(eq(modelUsage.requestId, requestId)));
    expect(events).toHaveLength(3);
    expect(events).toContainEqual(expect.objectContaining({
      ...details, requestId, costUsd: "0.00000032", reasoningTokens: 2, learnerId: learner,
    }));
    const { rows, today } = await getMetrics();
    expect(rows).toEqual([{ day: today, calls: 2, durations: [456, 456], input: 80, output: 6, cached: 20,
      model: "example/model", provider: "example", operation: "Goal checks" }]);
  } finally {
    await usingDatabase(db => db.delete(modelUsage).where(inArray(modelUsage.learnerId, [learner, other])));
  }
}, 30000);

test.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("links reply and goal calls to one session and detaches on deletion", async () => {
  vi.stubEnv("APP_MODE", "local");
  vi.stubEnv("MODEL_ENDPOINT_NETWORK", "local");
  vi.stubEnv("MODEL_BASE_URL", "https://example.test/v1");
  vi.stubEnv("MODEL_NAME", "test-model");
  vi.stubEnv("DECISION_MODEL", "decision-test");
  vi.stubEnv("MODEL_API_KEY", undefined);
  vi.stubEnv("MODEL_SETTINGS_ID", undefined);
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    const decision = String(init.body).includes("decision-test");
    return Response.json({
      choices: [{ message: { content: decision ? '{"achieved":[]}' : "Hallo!" } }],
      usage: { prompt_tokens: 20, completion_tokens: 3, cost: 0.42 },
    });
  }));
  const events = () => usingDatabase(db => db.select().from(modelUsage).where(eq(modelUsage.learnerId, learner)));
  try {
    const id = await startPractice(learner, { unitId: "a1-u01-introductions", scenarioId: "new-colleague" });
    await submitTurn(learner, id, { requestId: randomUUID(), text: "Hallo!" });
    const rows = await events();
    expect(new Set(rows.map(row => row.operation))).toEqual(new Set(["reply", "goals"]));
    expect(new Set(rows.map(row => row.requestId)).size).toBe(1);
    expect(rows[0]?.requestId).toBeTruthy();
    expect(rows.every(row => row.sessionId === id && row.costUsd === null)).toBe(true);
    await usingDatabase(db => db.delete(sessions).where(eq(sessions.id, id)));
    expect((await events()).map(row => row.sessionId)).toEqual(rows.map(() => null));
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await usingDatabase(async db => {
      await db.delete(modelUsage).where(eq(modelUsage.learnerId, learner));
      await db.delete(sessions).where(eq(sessions.learnerId, learner));
      await db.delete(profiles).where(eq(profiles.id, learner));
    });
  }
}, 30000);
