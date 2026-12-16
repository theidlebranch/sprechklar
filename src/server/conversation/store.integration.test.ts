import { learnerActivity } from "../activity";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { resolveLearnerId } from "../access";
import { connectDatabase } from "../db/client";
import { sessions } from "../db/schema";
import { analyzePractice, endPractice, listCompletedPractice, loadPractice, loadReport, simplifyPartnerTurn, startPractice, submitTurn } from "./store";

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("./model", () => ({ modelClient: () => generate }));
vi.mock("varlock/env", () => ({ ENV: process.env }));

const withDatabase = process.env.RUN_DATABASE_TESTS === "1";
const replyJSON = (reply: string) => JSON.stringify({ reply, achieved: [] });
const start = { unitId: "a1-u01-introductions", scenarioId: "new-colleague" };

describe.skipIf(!withDatabase)("saved turns in Postgres", () => {
  let sessionId: string | undefined;
  let learnerId: string;

  beforeEach(async () => {
    learnerId = await resolveLearnerId();
    vi.stubEnv("MODEL_BASE_URL", "https://example.test/v1");
    vi.stubEnv("MODEL_NAME", "test-model");
    vi.stubEnv("MODEL_SETTINGS_ID", undefined);
  });

  afterEach(async () => {
    generate.mockReset();
    vi.unstubAllEnvs();
    if (!sessionId) return;
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      await connection.db.delete(sessions).where(eq(sessions.id, sessionId));
    } finally {
      await connection.close();
      sessionId = undefined;
    }
  });

  test("recall survives failed analysis and is replaced once on retry", async () => {
    sessionId = await startPractice(learnerId, { ...start, manualTargets: ["der Apfel", "trinken", "das Buch"] });
    const spec = (await loadPractice(learnerId, sessionId))!.spec;
    expect(spec.recallTargets?.[0]?.forms).toContain("äpfel");
    expect(spec.lesson.knownWords).toContain("trinke");
    const said = "Ich trinke Wasser. Ich kaufe ein Apfel.";
    generate.mockResolvedValueOnce(replyJSON("Hallo!"));
    await submitTurn(learnerId, sessionId, { requestId: randomUUID(), text: said });
    expect(generate.mock.calls[0]?.[0][0].content).toContain("der Apfel");
    await endPractice(learnerId, sessionId);
    await endPractice(learnerId, sessionId);
    generate.mockResolvedValueOnce(null);
    await analyzePractice(learnerId, sessionId, false);
    expect((await loadReport(learnerId, sessionId))?.metrics.recall?.[0]?.outcome).toBe("independent");
    generate.mockResolvedValueOnce(JSON.stringify({
      mistakes: [{ turnIndex: 0, said: "ein Apfel", better: "einen Apfel", explanation: "Use the accusative." }],
      strength: null, focus: null,
    }));
    await analyzePractice(learnerId, sessionId, true);
    await analyzePractice(learnerId, sessionId, true);
    expect(generate).toHaveBeenCalledTimes(3);
    const saved = (await loadReport(learnerId, sessionId))!.metrics.recall;
    expect(saved?.map(item => item.outcome)).toEqual(["corrected", "independent", "unused"]);
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      const activity = await learnerActivity(connection.db, learnerId);
      expect(activity.filter(row => row.id === sessionId).map(row => row.recall)).toEqual([saved]);
    } finally {
      await connection.close();
    }
  });

  test("a grammar session saves its selected point and uses one ordinary report call", async () => {
    const grammarId = "A1-07";
    sessionId = await startPractice(learnerId, { unitId: "a1-u15-city", scenarioId: "moving", grammarId });
    const said = "Gibt es hier einen Park?";
    const grammar = [{ id: grammarId, turnIndex: 0, said, outcome: "independent" }];
    generate.mockResolvedValueOnce(replyJSON("Ja!"));
    await submitTurn(learnerId, sessionId, { requestId: randomUUID(), text: said });
    await endPractice(learnerId, sessionId);
    generate.mockResolvedValueOnce(JSON.stringify({ mistakes: [], strength: null, focus: null, grammar }));
    await analyzePractice(learnerId, sessionId, false);
    await analyzePractice(learnerId, sessionId, false);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1]?.[0][1].content).toContain('"grammarId":"A1-07"');
    expect((await loadReport(learnerId, sessionId))?.analysis?.grammar).toEqual(grammar);
    expect(await listCompletedPractice(learnerId)).toContainEqual(expect.objectContaining({ id: sessionId, grammarId }));
  });

  test("a third visit builds on retained evidence from this learner and scenario", async () => {
    const learner = randomUUID();
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      const first = await startPractice(learner, start);
      generate.mockResolvedValueOnce(JSON.stringify({ reply: "Hallo!", achieved: [{ goal: 0, said: "Ich heiße Mia." }] }));
      await submitTurn(learner, first, { requestId: randomUUID(), text: "Ich heiße Mia." });
      await endPractice(learner, first);
      generate.mockResolvedValueOnce(JSON.stringify({
        strength: { turnIndex: 0, said: "Ich heiße Mia.", explanation: "Clear introduction." }, mistakes: [], focus: null,
      }));
      await analyzePractice(learner, first, false);
      const second = await startPractice(learner, start);
      generate.mockResolvedValueOnce(replyJSON("Gut, danke!"));
      await submitTurn(learner, second, { requestId: randomUUID(), text: "Wie geht es du?" });
      await endPractice(learner, second);
      generate.mockResolvedValueOnce(JSON.stringify({
        strength: null, focus: null,
        mistakes: [{ turnIndex: 0, said: "Wie geht es du?", better: "Wie geht es dir?", explanation: "Use dir." }],
      }));
      await analyzePractice(learner, second, false);
      const third = await startPractice(learner, start);
      const plan = (await loadPractice(learner, third))?.spec.plan;
      expect(plan?.attempt).toBe(3);
      expect(plan?.goals).toContain("Ask your colleague’s name");
      generate.mockResolvedValueOnce(replyJSON("Hallo!"));
      await submitTurn(learner, third, { requestId: randomUUID(), text: "Hallo!" });
      const prompt = generate.mock.calls.at(-1)?.[0][0].content;
      expect(prompt).toContain("Wie geht es dir?");
      expect(prompt).toContain("Ich heiße Mia.");
      expect(prompt).toContain("Introduce yourself");
      await connection.db.update(sessions).set({ transcriptDeletedAt: new Date().toISOString() }).where(eq(sessions.id, first));
      generate.mockResolvedValueOnce(replyJSON("Hallo!"));
      await submitTurn(learner, third, { requestId: randomUUID(), text: "Guten Tag!" });
      expect(generate.mock.calls.at(-1)?.[0][0].content).not.toContain("Ich heiße Mia.");
    } finally {
      await connection.db.delete(sessions).where(eq(sessions.learnerId, learner));
      await connection.close();
    }
  });

  test("recovers a failed turn and reuses the saved reply for duplicate requests", async () => {
    sessionId = await startPractice(learnerId, start);
    const input = { requestId: randomUUID(), text: "Hallo! Ich heiße Anna." };
    generate.mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce(replyJSON("Hallo Anna! Wie geht es dir?"));
    await expect(submitTurn(learnerId, sessionId, input)).rejects.toMatchObject({ code: "MODEL_REPLY_FAILED" });
    const waiting = await loadPractice(learnerId, sessionId);
    expect(waiting?.pending).toEqual(input);
    expect(waiting?.turns).toHaveLength(1);
    const reply = await submitTurn(learnerId, sessionId, input);
    expect(await submitTurn(learnerId, sessionId, input)).toEqual(reply);
    expect(generate).toHaveBeenCalledTimes(2);
    expect((await loadPractice(learnerId, sessionId))?.turns).toHaveLength(2);
    await endPractice(learnerId, sessionId);
    expect((await loadPractice(learnerId, sessionId))?.ended).toBe(true);
    await expect(submitTurn(learnerId, sessionId, { ...input, requestId: randomUUID() }))
      .rejects.toMatchObject({ code: "SESSION_ENDED" });
  });

  test("simplifies only a saved partner reply without changing the transcript", async () => {
    sessionId = await startPractice(learnerId, start);
    const input = { requestId: randomUUID(), text: "Guten Tag." };
    generate.mockResolvedValueOnce(replyJSON("Guten Tag! Schön, dass du heute hier bist."));
    const partner = await submitTurn(learnerId, sessionId, input);
    const before = await loadPractice(learnerId, sessionId);
    generate.mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce("Hallo! Schön, dass du hier bist.");

    await expect(simplifyPartnerTurn(learnerId, sessionId, 0)).rejects.toMatchObject({ code: "PARTNER_REPLY_NOT_FOUND" });
    await expect(simplifyPartnerTurn(learnerId, sessionId, partner.index)).rejects.toMatchObject({ code: "SIMPLIFICATION_FAILED" });
    expect(await simplifyPartnerTurn(learnerId, sessionId, partner.index)).toBe("Hallo! Schön, dass du hier bist.");
    expect(generate).toHaveBeenCalledTimes(3);
    expect(await loadPractice(learnerId, sessionId)).toEqual(before);
  });

  test("serialises overlapping requests for the same turn", async () => {
    sessionId = await startPractice(learnerId, start);
    const input = { requestId: randomUUID(), text: "Guten Tag." };
    const delayed = Promise.withResolvers<string>();
    const started = Promise.withResolvers<void>();
    generate.mockImplementationOnce(() => {
      started.resolve();
      return delayed.promise;
    });
    const first = submitTurn(learnerId, sessionId, input);
    try {
      await started.promise;
      await expect(submitTurn(learnerId, sessionId, input)).rejects.toMatchObject({ code: "TURN_IN_PROGRESS" });
    } finally {
      delayed.resolve(replyJSON("Guten Tag! Wie heißt du?"));
      await first;
    }
    expect(generate).toHaveBeenCalledTimes(1);
    expect((await loadPractice(learnerId, sessionId))?.turns).toHaveLength(2);
  });

  test("loads existing local history and rejects another learner on every session operation", async () => {
    expect(learnerId).toBe("local");
    sessionId = await startPractice(learnerId, start);
    const request = { requestId: randomUUID(), text: "Guten Tag." };
    generate.mockResolvedValueOnce(replyJSON("Guten Tag! Wie heißt du?"));
    const reply = await submitTurn(learnerId, sessionId, request);
    const before = await loadPractice(learnerId, sessionId);
    expect(before?.turns).toHaveLength(2);

    const otherLearnerId = "other-learner";
    expect(await loadPractice(otherLearnerId, sessionId)).toBeNull();
    await expect(submitTurn(otherLearnerId, sessionId, request)).rejects.toMatchObject({ status: 404 });
    await expect(simplifyPartnerTurn(otherLearnerId, sessionId, reply.index)).rejects.toMatchObject({ status: 404 });
    await expect(endPractice(otherLearnerId, sessionId)).rejects.toMatchObject({ status: 404 });
    expect(await loadPractice(learnerId, sessionId)).toEqual(before);
    expect(generate).toHaveBeenCalledTimes(1);
  });
  test("claims analysis once and retries a failed report without changing its metrics", async () => {
    sessionId = await startPractice(learnerId, start);
    const id = sessionId;
    generate.mockResolvedValueOnce(replyJSON("Guten Tag! Wie heißt du?"));
    await submitTurn(learnerId, id, { requestId: randomUUID(), text: "Guten Tag." });
    await endPractice(learnerId, id);
    const queued = await loadReport(learnerId, id);
    expect(queued?.endedAt).toEqual(expect.any(String));
    const saved = (await listCompletedPractice(learnerId)).find(item => item.id === id);
    expect(saved).toMatchObject({ startedAt: expect.any(String), endedAt: queued?.endedAt, metrics: queued?.metrics });
    expect((await listCompletedPractice("other-learner")).some((entry) => entry.id === id)).toBe(false);
    expect(queued?.status).toBe("queued");
    expect(await loadReport("other-learner", id)).toBeNull();

    generate.mockRejectedValueOnce(new Error("timeout"));
    await Promise.all([analyzePractice(learnerId, id, false), analyzePractice(learnerId, id, false)]);
    expect(generate).toHaveBeenCalledTimes(2);
    expect((await loadReport(learnerId, id))?.status).toBe("failed");
    generate.mockResolvedValueOnce(JSON.stringify({
      mistakes: [], strength: { turnIndex: 0, said: "Guten Tag.", explanation: "You used a polite greeting." }, focus: null,
    }));
    await analyzePractice(learnerId, id, true);
    expect(await loadReport(learnerId, id)).toMatchObject({
      status: "ready", metrics: queued?.metrics, analysis: { strength: { said: "Guten Tag." } },
    });
    expect((await loadPractice(learnerId, id))?.turns).toHaveLength(2);
  });

  test("skips model analysis for empty sessions", async () => {
    sessionId = await startPractice(learnerId, start);
    await endPractice(learnerId, sessionId);
    await analyzePractice(learnerId, sessionId, false);
    expect((await loadReport(learnerId, sessionId))?.status).toBe("empty");
    expect(generate).not.toHaveBeenCalled();
  });

  test("keeps only the submitted message through retries, analysis and activity", async () => {
    sessionId = await startPractice(learnerId, start);
    const input = {
      requestId: randomUUID(), text: "Guten Tag, ich heiße Anna.",
    };
    generate.mockRejectedValueOnce(new Error("provider unavailable")).mockResolvedValueOnce(replyJSON("Guten Tag, Anna!"));
    await expect(submitTurn(learnerId, sessionId, input)).rejects.toMatchObject({ code: "MODEL_REPLY_FAILED" });
    const practice = await loadPractice(learnerId, sessionId);
    expect(practice?.pending).toEqual(input);
    expect(practice?.turns[0]).toMatchObject({ text: input.text });
    expect(practice?.turns[0]).not.toHaveProperty("rawTranscript");
    await expect(submitTurn(learnerId, sessionId, { ...input, text: "other" }))
      .rejects.toMatchObject({ code: "REQUEST_ID_REUSED" });
    await submitTurn(learnerId, sessionId, input);
    expect(generate.mock.calls[0]?.[0]).toEqual(expect.arrayContaining([{ role: "user", content: input.text }]));
    expect(generate.mock.calls[1]?.[0]).toEqual(expect.arrayContaining([{ role: "user", content: input.text }]));

    await endPractice(learnerId, sessionId);
    generate.mockResolvedValueOnce(JSON.stringify({ mistakes: [], strength: null, focus: null }));
    await analyzePractice(learnerId, sessionId, false);
    const prompt = generate.mock.calls.at(-1)?.[0]?.[1]?.content;
    expect(prompt).toContain(JSON.stringify({ index: 0, speaker: "learner", text: input.text }));
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      const completed = await learnerActivity(connection.db, learnerId);
      const entry = completed.find(item => item.id === sessionId);
      expect(entry?.words).toEqual(["guten", "tag", "ich", "heiße", "anna"]);
      expect(entry?.evidence).toEqual([
        { label: "Guten Tag", kind: "uncued" }, { label: "Ich heiße", kind: "uncued" },
      ]);
      expect(entry?.expressions).toEqual(["Guten Tag", "Ich heiße"]);
      expect(await learnerActivity(connection.db, randomUUID())).toEqual([]);
      await connection.db.update(sessions).set({ transcriptDeletedAt: new Date().toISOString() })
        .where(eq(sessions.id, sessionId));
      expect((await learnerActivity(connection.db, learnerId)).find(item => item.id === sessionId))
        .toMatchObject({ words: [], expressions: [], evidence: [], hasReport: false });
    } finally {
      await connection.close();
    }
  });

});

describe.skipIf(!withDatabase)("open B1 grammar", () => {
  test("a guided session keeps its focus through completion and yields a linked follow-up", async () => {
    const learner = randomUUID();
    const connection = connectDatabase(process.env.DATABASE_URL);
    vi.stubEnv("MODEL_BASE_URL", "https://example.test/v1");
    vi.stubEnv("MODEL_NAME", "test-model");
    vi.stubEnv("MODEL_SETTINGS_ID", undefined);
    try {
      const grammarId = "B1-20";
      const selection = { unitId: "open-b1", grammarId };
      const id = await startPractice(learner, { ...selection, scenarioId: "b1-20-2" });
      const said = "Wir haben Probleme mit der alten Heizung.";
      generate.mockResolvedValueOnce(replyJSON("Was ist los?"));
      await submitTurn(learner, id, { requestId: randomUUID(), text: said });
      await endPractice(learner, id);
      generate.mockResolvedValueOnce(JSON.stringify({ strength: null, focus: null, mistakes: [],
        grammar: [{ id: grammarId, outcome: "independent", turnIndex: 0, said }] }));
      await analyzePractice(learner, id, false);
      const activity = await learnerActivity(connection.db, learner);
      expect(activity[0]?.grammar?.[0]?.outcome).toBe("independent");
      const second = await startPractice(learner, {
        ...selection, scenarioId: "b1-20-1", followUpKey: "grammar:B1-20",
      });
      const spec = (await loadPractice(learner, second))?.spec;
      expect(spec?.followUp?.sources).toEqual([id]);
      expect(spec?.open?.level).toBe("B1");
      expect(generate).toHaveBeenCalledTimes(2);
    } finally {
      generate.mockReset();
      vi.unstubAllEnvs();
      await connection.db.delete(sessions).where(eq(sessions.learnerId, learner));
      await connection.close();
    }
  });
});
