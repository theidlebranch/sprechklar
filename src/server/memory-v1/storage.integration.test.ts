import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { analyzePractice, endPractice, loadReport, startPractice } from "../conversation/store";
import { changeReport } from "../conversation/report-actions";
import { Feedback } from "../../lib/schemas/feedback";
import { readMemoryReport } from "../conversation/memory-report";
import { correctionKey } from "../conversation/correction-key";
import { connectDatabase } from "../db/client";
import { categories, patterns, patternSettings, observations, memoryPublications, profiles, sessions, sessionAnalytics, turns } from "../db/schema";
import * as boundaries from "./boundaries";
import { forgetAll, forgetSkill, rejectExample } from "./boundaries";
import { exportMemory, importLegacySession, publishV1, readMemory, reprocessSession } from "./storage";

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("../settings/model-settings", () => ({ activeModel: async () => generate }));
vi.mock("varlock/env", () => ({ ENV: process.env }));

const fix = { turnIndex: 0, said: "mit den Bus", better: "mit dem Bus", explanation: "Use dative.", memory: "preposition-case" };
const word = { ...fix, said: "Sport spielen", better: "Sport treiben", memory: "word" };
const use = { turnIndex: 0, quote: "Heute fahre ich", skillId: "v2", outcome: "correct" };
const example = { mistakes: [fix, word], observations: [use, use], strength: null, focus: null };
const text = "Heute fahre ich mit den Bus. Ich möchte Sport spielen.";
const start = { unitId: "a1-u01-introductions", scenarioId: "new-colleague" };

describe.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("Memory v1 isolated synthetic sessions", () => {
  let connection: ReturnType<typeof connectDatabase>;
  let learner: string;
  beforeEach(() => {
    const target = new URL(process.env.DATABASE_URL);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
      target.searchParams.getAll("host").some(host => !host.startsWith("/"))) {
      throw new Error("Use an isolated local Postgres test database.");
    }
    learner = "memory-test-" + randomUUID();
    connection = connectDatabase(process.env.DATABASE_URL);
    generate.mockReset().mockResolvedValue(JSON.stringify(example));
  });
  afterEach(async () => {
    if (!connection || !learner) return;
    try {
      await connection.db.delete(sessions).where(eq(sessions.learnerId, learner));
      await connection.db.delete(profiles).where(eq(profiles.id, learner));
    } finally { await connection.close(); }
  });

  async function finished(format: "legacy" | "v1" = "v1") {
    const id = await startPractice(learner, start);
    await connection.db.insert(turns).values({ sessionId: id, index: 0, speaker: "learner",
      text, sentText: text, rawSttText: "Unsubmitted recognition" });
    await endPractice(learner, id);
    if (format === "legacy") {
      await connection.db.update(sessionAnalytics).set({ status: "ready", revision: 1,
        analysis: { mistakes: [fix, word], focus: null, strength: null } }).where(eq(sessionAnalytics.sessionId, id));
    } else await analyzePractice(learner, id, false);
    return id;
  }
  const memory = () => readMemory(connection.db, learner);
  const replay = (id: string) => reprocessSession(connection.db, learner, id, generate);
  const report = async (id: string) => (await connection.db.select().from(sessionAnalytics)
    .where(eq(sessionAnalytics.sessionId, id)))[0]!;
  const attempt = async (id: string) => (await memory()).rows.find(r => r.skill.id === id)?.evidence[0];

  test("without migration 0012 the report, feedback, export and deletion still work", async () => {
    const marker = await connection.db.transaction(boundaries.installed)
      ? vi.spyOn(boundaries, "installed").mockResolvedValue(false) : undefined;
    try {
      const id = await finished();
      expect(generate).toHaveBeenCalledOnce();
      expect(await loadReport(learner, id)).toMatchObject({
        status: "ready", analysis: { memoryIssue: "storage", mistakes: [{ said: fix.said }, { said: word.said }] },
        detail: { evidence: [] },
      });
      expect(await exportMemory(connection.db, learner)).toEqual({ version: 1, observations: [] });
      await changeReport(learner, id, { action: "dismiss", revision: 1, ...fix });
      expect((await report(id)).analysis?.mistakes).toHaveLength(1);
      await changeReport(learner, id, { action: "deleteTranscript", revision: 2 });
      expect((await report(id)).analysis).toBeNull();
    } finally { marker?.mockRestore(); }
  });

  test("one report call saves two grammar uses and one provisional word, with private owner access", async () => {
    const id = await finished();
    expect(generate).toHaveBeenCalledOnce();
    expect(JSON.stringify(generate.mock.calls)).not.toContain("Unsubmitted recognition");
    expect((await report(id)).analysis?.memoryIncomplete).toBeUndefined();
    expect((await memory()).words).toMatchObject([{ quote: word.said, correction: word.better }]);
    expect((await memory()).rows).toHaveLength(2);
    expect(await attempt("preposition-case")).toMatchObject({ quote: fix.said, correction: fix.better });
    const download = await exportMemory(connection.db, learner);
    expect(download).toMatchObject({ version: 2, archive: [], words: [{ quote: word.said }] });
    expect(download.observations).toHaveLength(2);
    expect(JSON.stringify(download)).not.toContain("Unsubmitted recognition");
    expect(await exportMemory(connection.db, "someone-else")).toEqual({ version: 2, observations: [], archive: [], words: [] });
    expect(await readMemory(connection.db, "someone-else")).toEqual({ rows: [], focus: [], words: [] });
    await expect(reprocessSession(connection.db, "someone-else", id, generate)).rejects.toMatchObject({ status: 404 });
    expect(generate).toHaveBeenCalledOnce();
    const before = await report(id);
    for (let i = 0; i < 2; i++) expect(await replay(id)).toMatchObject({ grammar: 2, words: 1 });
    expect(await report(id)).toEqual(before);
    expect(await importLegacySession(connection.db, learner, id)).toEqual({ skipped: true });
    expect((await memory()).words).toHaveLength(1);
    expect((await memory()).rows.map(r => r.attempts)).toEqual([1, 1]);
  });

  test("replay cannot promote report-only corrections and empty runs preserve eligibility", async () => {
    generate.mockResolvedValueOnce(JSON.stringify({ ...example, mistakes: [{ ...fix, memory: null }, word] }));
    const id = await finished();
    expect(await attempt("preposition-case")).toBeUndefined();
    generate.mockResolvedValueOnce(JSON.stringify({ ...example, mistakes: [], observations: [] }));
    expect(await replay(id)).toMatchObject({ grammar: 0, words: 0 });
    expect(await replay(id)).toMatchObject({ grammar: 1, words: 1 });
    expect(await attempt("preposition-case")).toBeUndefined();
  });

  test("migrates only unambiguous linked legacy evidence twice and respects prior forgetting", async () => {
    const id = await finished("legacy");
    const previous = await report(id);
    const db = connection.db;
    const [category] = await db.insert(categories).values({ name: learner, description: "Test" }).returning();
    try {
      let successId = "";
      for (const [title, correction] of [["Dative prepositions", fix], ["Verb in second place", null], [learner, null]] as const) {
        const [pattern] = await db.insert(patterns).values({ categoryId: category!.id, title, description: "Test" }).returning();
        if (title === "Verb in second place") successId = pattern!.id;
        await db.insert(observations).values({ sessionId: id, turnIndex: 0, patternId: pattern!.id,
          outcome: correction ? "mistake" : "independent", evidence: correction?.said ?? use.quote,
          correctionKey: correction && correctionKey(correction) });
      }
      expect(await memory()).toEqual({ rows: [], focus: [], words: [] });
      expect(await exportMemory(db, learner)).toMatchObject({ archive: expect.arrayContaining([expect.objectContaining({ title: learner })]) });
      for (let i = 0; i < 2; i++) expect(await importLegacySession(db, learner, id))
        .toMatchObject({ grammar: 2, words: 0, review: [learner] });
      expect(await report(id)).toEqual(previous);
      expect(await db.select().from(observations).where(eq(observations.sessionId, id))).toHaveLength(3);
      const records = await db.select().from(observations).where(eq(observations.sessionId, id));
      const mistake = records.find(row => row.outcome === "mistake")!;
      await db.insert(patternSettings).values({ learnerId: learner, patternId: mistake.patternId,
        forgottenBefore: new Date().toISOString() });
      expect(await replay(id)).toMatchObject({ grammar: 1, words: 0 });
      expect(await attempt("preposition-case")).toBeUndefined();
      expect(await exportMemory(db, learner)).toMatchObject({ archive: [], observations: [{ skillId: "v2" }] });
      const success = records.find(row => row.patternId === successId)!;
      await db.update(sessionAnalytics).set({ feedback: Feedback.parse({
        rejectedMemory: [boundaries.legacyFingerprint(success)],
      }) }).where(eq(sessionAnalytics.sessionId, id));
      expect(await replay(id)).toMatchObject({ grammar: 0, words: 0 });
      await db.transaction(tx => forgetAll(tx, learner));
      expect(await exportMemory(db, learner)).toMatchObject({ archive: [], observations: [], words: [] });
    } finally {
      await db.delete(patternSettings).where(eq(patternSettings.learnerId, learner));
      await db.delete(sessions).where(eq(sessions.id, id));
      await db.delete(patterns).where(eq(patterns.categoryId, category!.id));
      await db.delete(categories).where(eq(categories.id, category!.id));
    }
  });

  test("rejection survives replacement and skill or global reset cannot refill old evidence", async () => {
    const id = await finished();
    const wordId = (await memory()).words[0]!.id;
    const row = (await attempt("v2"))!;
    await expect(connection.db.transaction(tx => rejectExample(tx, "another", wordId, "word"))).rejects.toMatchObject({ status: 404 });
    await connection.db.transaction(async tx => {
      await rejectExample(tx, learner, wordId, "word");
      await rejectExample(tx, learner, row.id, "grammar");
    });
    expect(await replay(id)).toMatchObject({ grammar: 1, words: 0 });
    await connection.db.transaction(tx => forgetSkill(tx, learner, "preposition-case"));
    expect(await replay(id)).toMatchObject({ grammar: 0, words: 0 });
    expect((await report(id)).analysis?.mistakes).toHaveLength(2);
    const fresh = await finished();
    expect((await memory()).rows).toHaveLength(2);
    await connection.db.transaction(tx => forgetAll(tx, learner));
    expect(await replay(fresh)).toMatchObject({ grammar: 0, words: 0 });
    expect(await memory()).toEqual({ rows: [], focus: [], words: [] });
  });

  test("dismissals and accepted rechecks keep correction identity, edits and disputes erase evidence", async () => {
    const id = await finished();
    await changeReport(learner, id, { action: "dismiss", revision: 1, ...fix });
    expect(await attempt("preposition-case")).toBeUndefined();
    expect((await memory()).words).toHaveLength(1);
    generate.mockResolvedValueOnce(JSON.stringify({ correction: fix }));
    await changeReport(learner, id, { action: "recheck", revision: 2, ...fix });
    expect(await attempt("preposition-case")).toBeUndefined();
    await changeReport(learner, id, { action: "accept", revision: 3, turnIndex: 0 });
    expect(await attempt("preposition-case")).toBeDefined();
    await changeReport(learner, id, { action: "dismiss", revision: 4, ...word });
    expect((await memory()).words).toHaveLength(0);
    await changeReport(learner, id, { action: "edit", revision: 5, turnIndex: 0, text: "Ich gehe zu Fuß." });
    expect((await memory()).rows).toHaveLength(0);
    const other = await finished();
    await changeReport(learner, other, { action: "dispute", revision: 1, turnIndex: 0 });
    expect(await memory()).toEqual({ rows: [], words: [], focus: [] });
  });

  test("accepting feedback survives a failure to store the new example", async () => {
    const id = await finished();
    await changeReport(learner, id, { action: "dismiss", revision: 1, ...fix });
    generate.mockResolvedValueOnce(JSON.stringify({ correction: fix }));
    await changeReport(learner, id, { action: "recheck", revision: 2, ...fix });
    const failure = vi.spyOn(boundaries, "boundaries").mockRejectedValueOnce(new Error("storage unavailable"));
    try {
      await changeReport(learner, id, { action: "accept", revision: 3, turnIndex: 0 });
      expect((await report(id)).analysis).toMatchObject({
        memoryIssue: "storage", mistakes: expect.arrayContaining([expect.objectContaining({ said: fix.said })]),
      });
      expect(await attempt("preposition-case")).toBeUndefined();
      expect((await memory()).words).toHaveLength(1);
    } finally { failure.mockRestore(); }
  });

  test("transcript erasure beats late processing and session deletion cascades", async () => {
    const id = await finished();
    await expect(reprocessSession(connection.db, learner, id, async () => {
      await changeReport(learner, id, { action: "deleteTranscript", revision: 1 });
      return JSON.stringify(example);
    })).rejects.toMatchObject({ status: 404 });
    expect(await memory()).toEqual({ rows: [], words: [], focus: [] });
    expect((await report(id)).feedback).toBeNull();
    expect(await connection.db.select().from(memoryPublications).where(eq(memoryPublications.sessionId, id))).toEqual([]);
    const second = await finished();
    await changeReport(learner, second, { action: "deleteSession", revision: 1 });
    expect(await memory()).toEqual({ rows: [], words: [], focus: [] });
  });

  test("a failed replay keeps the previous publication, a successful empty replay clears both lists", async () => {
    const id = await finished();
    const before = await memory();
    generate.mockResolvedValueOnce("invalid");
    await expect(replay(id)).rejects.toMatchObject({ status: 422 });
    expect(await memory()).toEqual(before);
    generate.mockResolvedValueOnce(JSON.stringify({ ...example, mistakes: [], observations: [] }));
    expect(await replay(id)).toMatchObject({ grammar: 0, words: 0 });
    expect(await memory()).toEqual({ rows: [], words: [], focus: [] });
  });

  test("transaction failure after replacing both lists restores the original evidence and row IDs", async () => {
    const id = await finished();
    const before = await memory();
    const result = readMemoryReport(JSON.stringify({ ...example, mistakes: [], observations: [] }),
      [{ index: 0, text, speaker: "learner" }], "A1", Feedback.parse({}))!;
    await expect(connection.db.transaction(async tx => {
      const replacement = await publishV1(tx, learner, id, 1, result);
      expect(replacement).toMatchObject({ grammar: 0, words: 0 });
      throw new Error("simulate failure before commit");
    })).rejects.toThrow("simulate failure before commit");
    expect(await memory()).toEqual(before);
  });

  test("dismissal during replay wins against stale data, including attempts to relabel its quote", async () => {
    const id = await finished();
    await expect(reprocessSession(connection.db, learner, id, async () => {
      await changeReport(learner, id, { action: "dismiss", revision: 1, ...fix });
      return JSON.stringify(example);
    })).rejects.toMatchObject({ status: 409 });
    expect(await attempt("preposition-case")).toBeUndefined();
    expect(await attempt("v2")).toBeDefined();
    expect((await memory()).words).toHaveLength(1);
    generate.mockResolvedValueOnce(JSON.stringify({ ...example, mistakes: [word], observations: [{ ...use, quote: fix.said }] }));
    expect(await replay(id)).toMatchObject({ grammar: 0, words: 1 });
  });
});
