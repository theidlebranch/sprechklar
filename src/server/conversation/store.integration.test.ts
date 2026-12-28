import { reportCorrections, forgetMemory, learningHistory, publishMemory, catalogue } from "../memory";
import { learnerActivity } from "../activity";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { resolveLearnerId } from "../access";
import { connectDatabase } from "../db/client";
import { changeReport } from "./report-actions";
import { sessionAnalytics, sessions, turns } from "../db/schema";
import { analyzePractice, endPractice, listCompletedPractice, loadPractice, loadReport, simplifyPartnerTurn, startPractice, submitTurn } from "./store";

const { generate, decide } = vi.hoisted(() => ({ generate: vi.fn(), decide: vi.fn() }));
vi.mock("./model", () => ({
  modelClient: (configuration: { model?: string } | undefined) => configuration?.model === "decision-test" ? decide : generate,
}));
vi.mock("varlock/env", () => ({ ENV: process.env }));

const withDatabase = process.env.RUN_DATABASE_TESTS === "1";
const partnerReply = (reply: string) => reply;
const start = { unitId: "a1-u01-introductions", scenarioId: "new-colleague" };

describe.skipIf(!withDatabase)("saved turns in Postgres", () => {
  let sessionId: string | undefined;
  let learnerId: string;

  beforeEach(async () => {
    vi.stubEnv("APP_MODE", "local");
    learnerId = await resolveLearnerId();
    vi.stubEnv("MODEL_BASE_URL", "https://example.test/v1");
    vi.stubEnv("MODEL_NAME", "test-model");
    vi.stubEnv("DECISION_MODEL", "decision-test");
    vi.stubEnv("MODEL_SETTINGS_ID", undefined);
    decide.mockResolvedValue(JSON.stringify({ achieved: [] }));
  });

  afterEach(async () => {
    generate.mockReset();
    decide.mockReset();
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

  const correction = { turnIndex: 0, said: "ein Apfel", better: "einen Apfel" };
  const finding = { ...correction, explanation: "Use the accusative." };
  const analysis = JSON.stringify({ mistakes: [finding], focus: finding, strength: null });

  async function finished() {
    const id = sessionId = await startPractice(learnerId, { ...start, manualTargets: ["der Apfel"] });
    decide.mockResolvedValueOnce(JSON.stringify({ achieved: [{ goal: 0, said: "ein Apfel", better: "einen Apfel" }] }));
    generate.mockResolvedValueOnce("Hallo!");
    await submitTurn(learnerId, id, { requestId: randomUUID(), text: "Ich kaufe ein Apfel." });
    await endPractice(learnerId, id);
    return id;
  }

  test("a saved partner-first preference cannot insert a turn before an A1 scene", async () => {
    const id = sessionId = await startPractice(learnerId, {
      unitId: "a1-u01-introductions", scenarioId: "language-course", partnerFirst: true,
    });
    const practice = await loadPractice(learnerId, id);
    expect(practice?.turns).toEqual([]);
    expect(practice?.spec.plan?.scene?.setup).toContain("offers you the seat");
    expect(generate).not.toHaveBeenCalled();
    expect(decide).not.toHaveBeenCalled();
  });

  test("an early semantic farewell gets credit without completing a partial session", async () => {
    const id = sessionId = await startPractice(learnerId, start);
    const text = "Mach's gut!";
    decide.mockResolvedValueOnce(JSON.stringify({ achieved: [{ goal: 6, said: text }] }));
    generate.mockResolvedValueOnce("Bis bald!");
    await submitTurn(learnerId, id, { requestId: randomUUID(), text });
    await endPractice(learnerId, id);
    expect((await listCompletedPractice(learnerId)).find(item => item.id === id))
      .toMatchObject({count: 1, completed: false});
  });

  test("a recovered goal is removed only when its own evidence is disputed", async () => {
    const id = sessionId = await startPractice(learnerId, start);
    generate.mockResolvedValue("Hallo!");
    decide.mockResolvedValueOnce('{"achieved":[]}').mockResolvedValueOnce(JSON.stringify({
      achieved: [{goal: 0, said: "Ich heiße Mia"}, {goal: 1, said: "Das ist Lea"}],
    }));
    for (const text of ["Ich heiße Mia.", "Das ist Lea."])
      await submitTurn(learnerId, id, {requestId: randomUUID(), text});
    await endPractice(learnerId, id);
    generate.mockResolvedValueOnce(JSON.stringify({mistakes: [], learning: [], focus: null, strength: null}));
    await analyzePractice(learnerId, id, false);
    await changeReport(learnerId, id, {action: "dispute", turnIndex: 2, revision: 1});
    expect((await loadReport(learnerId, id))?.practice.turns[3]).toMatchObject({
      check: {achieved: [0], goalSources: [{goal: 0, turnIndex: 0}]},
    });
    await changeReport(learnerId, id, {action: "dispute", turnIndex: 0, revision: 2});
    expect((await loadReport(learnerId, id))?.practice.turns[3]).toMatchObject({check: {achieved: [], goalSources: []}});
  });

  test("unassigned report corrections stay private and disappear on dispute", async () => {
    const id = await finished();
    generate.mockResolvedValueOnce(analysis);
    await analyzePractice(learnerId, id, false);
    const visible = async () => (await reportCorrections(learnerId, [])).filter(row => row.sessionId === id);
    expect(await visible()).toMatchObject([finding]);
    expect(await reportCorrections("another", [])).toEqual([]);
    await changeReport(learnerId, id, {action: "dispute", turnIndex: 0, revision: 1});
    expect(await visible()).toEqual([]);
  });

  test("shared lessons, private observations and forgetting survive republication", async () => {
    const id = await finished();
    const item = {turnIndex:0,said:"ein Apfel",category:"Grammatical cases",pattern:"Accusative articles", outcome:"mistake" as const};
    const document = JSON.stringify({mistakes:[finding],strength:null,focus:null,learning:[item,item]});
    generate.mockResolvedValueOnce(["```json", document, "```"].join("\n"));
    await analyzePractice(learnerId,id,false);
    const history = (await learningHistory(learnerId)).filter(row=>row.sessionId===id);
    expect(history).toHaveLength(1);
    expect(history[0]?.correction).toBeUndefined();
    const detailed = (await learningHistory(learnerId, true)).find(row => row.sessionId === id);
    expect(detailed?.correction).toEqual({better: finding.better, explanation: finding.explanation});
    expect((await catalogue(learnerId)).patterns.filter(p=>p.pattern===item.pattern)).toMatchObject([{revisit: true}]);
    expect((await catalogue("another")).patterns.find(p=>p.pattern===item.pattern)?.revisit).toBeNull();
    expect(await learningHistory("another")).toEqual([]);
    const row = history[0]!;
    expect((await reportCorrections(learnerId, await learningHistory(learnerId, true))).some(r => r.sessionId === id)).toBe(false);
    await forgetMemory(learnerId,row.patternId);
    expect((await reportCorrections(learnerId, [])).some(r => r.sessionId === id)).toBe(false);
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      await connection.db.transaction(tx=>publishMemory(tx,learnerId,id,row.date!,[{...item,correctionKey:"key"}]));
      expect((await learningHistory(learnerId)).filter(r=>r.sessionId===id)).toEqual([]);
    } finally { await connection.close(); }
  });

  test("a failed observation foreign key does not discard other patterns", async () => {
    const id = await finished();
    const item = {turnIndex: 0, said: "ein Apfel", category: "Grammatical cases", pattern: "Accusative articles",
      outcome: "mistake" as const, correctionKey: "test"};
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      const errors = await connection.db.transaction(tx => publishMemory(tx, learnerId, id, new Date().toISOString(),
        [item, {...item, pattern: "Dative articles", turnIndex: 999}]));
      expect(errors).toBe(1);
      expect((await learningHistory(learnerId)).filter(row => row.sessionId === id).map(row => row.title))
        .toEqual([item.pattern]);
    } finally { await connection.close(); }
  });

  test("dismissal removes only supported learning evidence", async()=>{
    const id = await finished();
    generate.mockResolvedValueOnce(JSON.stringify({mistakes:[finding],strength:null,focus:null,
      learning:[{...correction,outcome:"mistake",category:"Grammatical cases",pattern:"Accusative articles"}]}));
    await analyzePractice(learnerId,id,false);
    expect((await learningHistory(learnerId)).some(r=>r.sessionId===id)).toBe(true);
    await changeReport(learnerId,id,{action:"dismiss",revision:1,...correction});
    expect((await learningHistory(learnerId)).some(r=>r.sessionId===id)).toBe(false);
  });

  test("reset during analysis blocks publication while retaining corrections", async () => {
    const id = await finished();
    const model = pauseModel();
    const job = analyzePractice(learnerId, id, false);
    await model.started;
    await forgetMemory(learnerId);
    model.release(JSON.stringify({mistakes:[finding],strength:null,focus:null,
      learning:[{...correction,outcome:"mistake",category:"Grammatical cases",pattern:"Accusative articles"}]}));
    await job;
    expect((await loadReport(learnerId, id))?.analysis?.mistakes).toEqual([finding]);
    expect(await learningHistory(learnerId)).toEqual([]);
  });

  test("invalid learning output preserves the report", async () => {
    const id = await finished();
    generate.mockResolvedValueOnce(JSON.stringify({mistakes:[finding],strength:null,focus:null,learning:"invalid"}));
    await analyzePractice(learnerId,id,false);
    expect(await loadReport(learnerId,id)).toMatchObject({status:"ready",analysis:{mistakes:[finding],memoryIncomplete:true,memoryIssue:"classification"}});
  });

  function pauseModel() {
    const started = Promise.withResolvers<void>();
    const result = Promise.withResolvers<string>();
    generate.mockImplementationOnce(() => {
      started.resolve();
      return result.promise;
    });
    return { started: started.promise, release: result.resolve };
  }

  test("disputes remove evidence and edits replace every stored copy before explicit review", async () => {
    const id = await finished();
    generate.mockResolvedValueOnce(analysis);
    await analyzePractice(learnerId, id, false);
    expect((await loadReport(learnerId, id))?.metrics.recall?.[0]?.outcome).toBe("corrected");
    const dispute = { action: "dispute", turnIndex: 0, revision: 1 } as const;
    await expect(changeReport("another", id, dispute)).rejects.toMatchObject({ status: 404 });
    await expect(changeReport(learnerId, id, { ...dispute, turnIndex: 1 })).rejects.toMatchObject({ status: 409 });
    await changeReport(learnerId, id, dispute);
    await expect(changeReport(learnerId, id, dispute)).rejects.toMatchObject({ status: 409 });
    const report = await loadReport(learnerId, id);
    expect(report?.metrics).toEqual({ version: 2, learnerTurns: 1, sentences: 0, distinctWords: 0 });
    expect(report?.analysis).toMatchObject({ mistakes: [], focus: null });
    expect(report?.practice.turns[1]).toMatchObject({ check: { achieved: [], goalCorrections: [] } });
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      const feed = await learnerActivity(connection.db, learnerId);
      expect(feed.find(item => item.id === id)).toMatchObject({
        hasTrustedTurns: false, words: [], evidence: [], recall: undefined,
      });
      await changeReport(learnerId, id, { action: "edit", turnIndex: 0, text: "Ich esse Apfel.", revision: 2 });
      expect(generate).toHaveBeenCalledTimes(2);
      const revised = await loadReport(learnerId, id);
      expect(JSON.stringify(revised)).not.toContain("ein Apfel");
      expect(revised?.metrics).toMatchObject({ learnerTurns: 1, sentences: 1, distinctWords: 3 });
      expect(revised?.metrics.recall?.[0]?.outcome).toBe("independent");
      generate.mockResolvedValueOnce(JSON.stringify({ correction: { ...finding, said: "Apfel" } }));
      await changeReport(learnerId, id, { action: "recheck", turnIndex: 0, revision: 3 });
      expect((await loadReport(learnerId, id))?.metrics.recall?.[0]?.outcome).toBe("independent");
      await changeReport(learnerId, id, { action: "accept", turnIndex: 0, revision: 4 });
      const updated = (await learnerActivity(connection.db, learnerId)).find(item => item.id === id);
      expect(updated?.recall?.[0]?.outcome).toBe("corrected");
      expect(updated?.words).toEqual(["ich", "esse", "apfel"]);
    } finally {
      await connection.close();
    }
  });

  test("dismissing live feedback invalidates running analysis and survives a full retry", async () => {
    const id = await finished();
    const model = pauseModel();
    const running = analyzePractice(learnerId, id, false);
    await model.started;
    await changeReport(learnerId, id, { action: "dismiss", revision: 0, ...correction });
    model.release(analysis);
    await running;
    expect(await loadReport(learnerId, id)).toMatchObject({ status: "failed", analysis: null, revision: 1 });
    await analyzePractice(learnerId, id, true, 0);
    expect(generate).toHaveBeenCalledTimes(2);
    generate.mockResolvedValueOnce(analysis);
    await analyzePractice(learnerId, id, true, 1);
    const saved = await loadReport(learnerId, id);
    expect(saved?.analysis).toMatchObject({ mistakes: [], focus: null });
    expect(saved?.metrics.recall?.[0]?.outcome).toBe("independent");
    expect(saved?.practice.turns[1]).toMatchObject({ check: { achieved: [0], goalCorrections: [] } });
  });

  test("edits win against late analysis and stay out of subsequent whole-report retries", async () => {
    const id = sessionId = await startPractice(learnerId, { ...start, manualTargets: ["der Apfel", "trinken"] });
    for (const text of ["Ich kaufe ein Apfel.", "Ich trinke Wasser."]) {
      generate.mockResolvedValueOnce(partnerReply("Hallo!"));
      await submitTurn(learnerId, id, { requestId: randomUUID(), text });
    }
    await endPractice(learnerId, id);
    const model = pauseModel();
    const running = analyzePractice(learnerId, id, false);
    await model.started;
    await changeReport(learnerId, id, { action: "edit", text: "Ich esse Obst.", turnIndex: 0, revision: 0 });
    model.release(analysis);
    await running;
    expect(JSON.stringify(await loadReport(learnerId, id))).not.toContain("ein Apfel");
    generate.mockResolvedValueOnce(analysis);
    await analyzePractice(learnerId, id, true, 1);
    const prompt = generate.mock.calls.at(-1)?.[0][1].content;
    expect(prompt).not.toContain("Ich esse Obst.");
    expect(prompt).not.toContain("ein Apfel");
    expect(prompt).toContain("Ich trinke Wasser.");
    expect((await loadReport(learnerId, id))?.analysis?.mistakes).toEqual([]);
    await changeReport(learnerId, id, { action: "dispute", turnIndex: 0, revision: 2 });
    expect((await loadReport(learnerId, id))?.metrics.recall?.map(item => item.label)).toEqual(["trinken"]);
  });

  test.each(["deleteTranscript", "deleteSession"] as const)("%s wins against running analysis", async action => {
    const id = await finished();
    const model = pauseModel();
    const running = analyzePractice(learnerId, id, false);
    await model.started;
    await changeReport(learnerId, id, { action, revision: 0 });
    model.release(analysis);
    await running;
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      const { db } = connection;
      expect(await db.select().from(turns).where(eq(turns.sessionId, id))).toEqual([]);
      if (action === "deleteTranscript") {
        await analyzePractice(learnerId, id, true);
        const [record] = await db.select().from(sessionAnalytics).where(eq(sessionAnalytics.sessionId, id));
        expect(record).toMatchObject({ analysis: null, feedback: null, lease: null, revision: 1 });
        expect(record?.metrics).toEqual({ goalCount: expect.any(Number), goodbyeReached: expect.any(Boolean), version: 2, learnerTurns: 1, sentences: 1, distinctWords: 4 });
        expect((await learnerActivity(db, learnerId)).find(row => row.id === id)).toMatchObject({ words: [], transcriptDeleted: true });
        await changeReport(learnerId, id, { action: "deleteSession", revision: 1 });
      }
      expect(await loadReport(learnerId, id)).toBeNull();
      expect(await db.select().from(sessionAnalytics).where(eq(sessionAnalytics.sessionId, id))).toEqual([]);
      expect((await learnerActivity(db, learnerId)).some(row => row.id === id)).toBe(false);
      expect(generate).toHaveBeenCalledTimes(2);
    } finally {
      await connection.close();
    }
  });

  test.each(["invalid", JSON.stringify({ correction: finding })])("erasure prevents stale recheck publication or retry (%s)", async raw => {
    const id = await finished();
    await changeReport(learnerId, id, { action: "dismiss", revision: 0, ...correction });
    const model = pauseModel();
    const running = changeReport(learnerId, id, { action: "recheck", revision: 1, ...correction });
    await model.started;
    await changeReport(learnerId, id, { action: "deleteTranscript", revision: 1 });
    model.release(raw);
    await expect(running).rejects.toMatchObject({ status: 409 });
    expect(generate).toHaveBeenCalledTimes(2);
    expect(await loadReport(learnerId, id)).toMatchObject({ deleted: true, revision: 2, feedback: { dismissed: [] } });
  });

  test("recall survives failed analysis and is replaced once on retry", async () => {
    sessionId = await startPractice(learnerId, { ...start, manualTargets: ["der Apfel", "trinken", "das Buch"] });
    const spec = (await loadPractice(learnerId, sessionId))!.spec;
    expect(spec.recallTargets?.[0]?.forms).toContain("äpfel");
    expect(spec.lesson.knownWords).toContain("trinke");
    const said = "Ich trinke Wasser. Ich kaufe ein Apfel.";
    generate.mockResolvedValueOnce(partnerReply("Hallo!"));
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
    generate.mockResolvedValueOnce(partnerReply("Ja!"));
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
      decide.mockResolvedValueOnce(JSON.stringify({ achieved: [{ goal: 0, said: "Ich heiße Mia." }] }));
      generate.mockResolvedValueOnce("Hallo!");
      await submitTurn(learner, first, { requestId: randomUUID(), text: "Ich heiße Mia." });
      await endPractice(learner, first);
      generate.mockResolvedValueOnce(JSON.stringify({
        strength: { turnIndex: 0, said: "Ich heiße Mia.", explanation: "Clear introduction." }, mistakes: [], focus: null,
      }));
      await analyzePractice(learner, first, false);
      const second = await startPractice(learner, start);
      generate.mockResolvedValueOnce(partnerReply("Gut, danke!"));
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
      expect(plan?.goals).toContain("Ask where the team has lunch");
      generate.mockResolvedValueOnce(partnerReply("Hallo!"));
      await submitTurn(learner, third, { requestId: randomUUID(), text: "Hallo!" });
      const prompt = generate.mock.calls.at(-1)?.[0][0].content;
      expect(prompt).toContain('"correction":"Wie geht es dir?"');
      expect(prompt).toContain("Ich heiße Mia.");
      expect(prompt).toContain("Introduce yourself");
      await changeReport(learner, second, {
        action: "dismiss", turnIndex: 0, said: "Wie geht es du?", better: "Wie geht es dir?", revision: 1,
      });
      await changeReport(learner, first, { action: "dispute", turnIndex: 0, revision: 1 });
      generate.mockResolvedValueOnce(partnerReply("Hallo!"));
      await submitTurn(learner, third, { requestId: randomUUID(), text: "Guten Tag!" });
      expect(generate.mock.calls.at(-1)?.[0][0].content).not.toContain("Ich heiße Mia.");
      expect(generate.mock.calls.at(-1)?.[0][0].content).not.toContain('"correction":"Wie geht es dir?"');
      const next = await startPractice(learner, start);
      expect((await loadPractice(learner, next))?.spec.plan?.previous).toEqual([second]);
    } finally {
      await connection.db.delete(sessions).where(eq(sessions.learnerId, learner));
      await connection.close();
    }
  });

  test("recovers a failed turn and reuses the saved reply for duplicate requests", async () => {
    sessionId = await startPractice(learnerId, start);
    const input = { requestId: randomUUID(), text: "Hallo! Ich heiße Anna." };
    generate.mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce(partnerReply("Hallo Anna! Wie geht es dir?"));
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
    generate.mockResolvedValueOnce(partnerReply("Guten Tag! Schön, dass du heute hier bist."));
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
      delayed.resolve(partnerReply("Guten Tag! Wie heißt du?"));
      await first;
    }
    expect(generate).toHaveBeenCalledTimes(1);
    expect((await loadPractice(learnerId, sessionId))?.turns).toHaveLength(2);
  });

  test("loads existing local history and rejects another learner on every session operation", async () => {
    expect(learnerId).toBe("local");
    sessionId = await startPractice(learnerId, start);
    const request = { requestId: randomUUID(), text: "Guten Tag." };
    generate.mockResolvedValueOnce(partnerReply("Guten Tag! Wie heißt du?"));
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
    generate.mockResolvedValueOnce(partnerReply("Guten Tag! Wie heißt du?"));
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

  test("stores speech once across retries and isolates recognition from models and reports", async () => {
    sessionId = await startPractice(learnerId, start);
    const input = {
      requestId: randomUUID(), text: "Hello!",
      speaking: {
        takes: [{ text: " Hallo!", confidence: 0.8, start: new Date(500).toISOString(), end: new Date(1500).toISOString() }],
        firstTypedAt: new Date(1600).toISOString(), typingMs: 200, partnerTtsEndedAt: null, hintTierUsed: 0,
      },
    };
    generate.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("Guten Tag!");
    await expect(submitTurn(learnerId, sessionId, input)).rejects.toThrow();
    await submitTurn(learnerId, sessionId, { requestId: input.requestId, text: input.text });
    await endPractice(learnerId, sessionId);
    generate.mockResolvedValueOnce(JSON.stringify({ mistakes: [], strength: null, focus: null, englishFallbackTurns: [0] }));
    await analyzePractice(learnerId, sessionId, false);
    expect(JSON.stringify(generate.mock.calls)).not.toContain(" Hallo!");
    const report = await loadReport(learnerId, sessionId);
    expect(JSON.stringify(report)).not.toContain(" Hallo!");
    const connection = connectDatabase(process.env.DATABASE_URL);
    try {
      const rows = await connection.db.select().from(turns).where(eq(turns.sessionId, sessionId));
      expect(rows).toHaveLength(2);
      expect(rows.every(row => row.createdAt)).toBe(true);
      expect(rows.find(row => row.index === 0)).toMatchObject({
        rawSttText: " Hallo!", sentText: "Hello!", editDistance: 2, inputMode: "mixed", sttConfidence: 0.8,
        speakingMs: 1000, activeMs: 1200, usedEnglishFallback: true,
      });
      const [session] = await connection.db.select().from(sessions).where(eq(sessions.id, sessionId));
      expect(session?.activeMs).toBe(1200);
      const activity = (await learnerActivity(connection.db, learnerId)).find(item => item.id === sessionId);
      expect(activity).toMatchObject({ activeMs: 1200, stats: {
        average: 1, longest: 1, latency: null, typed: 0, spoken: 1, hints: 0, corrections: 1, english: 1,
      } });
      expect(JSON.stringify(activity)).not.toContain(" Hallo!");
      await changeReport(learnerId, sessionId, { action: "deleteTranscript", revision: report!.revision });
      expect(await connection.db.select().from(turns).where(eq(turns.sessionId, sessionId))).toEqual([]);
    } finally { await connection.close(); }
  });

  test("keeps only the submitted message through retries, analysis and activity", async () => {
    sessionId = await startPractice(learnerId, start);
    const input = {
      requestId: randomUUID(), text: "Guten Tag, ich heiße Anna.",
    };
    generate.mockRejectedValueOnce(new Error("provider unavailable")).mockResolvedValueOnce(partnerReply("Guten Tag, Anna!"));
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
    vi.stubEnv("APP_MODE", "local");
    vi.stubEnv("MODEL_BASE_URL", "https://example.test/v1");
    vi.stubEnv("MODEL_NAME", "test-model");
    vi.stubEnv("DECISION_MODEL", "decision-test");
    vi.stubEnv("MODEL_SETTINGS_ID", undefined);
    decide.mockResolvedValue(JSON.stringify({ achieved: [] }));
    try {
      const grammarId = "B1-20";
      const selection = { unitId: "open-b1", grammarId };
      const id = await startPractice(learner, { ...selection, scenarioId: "b1-20-2" });
      const said = "Wir haben Probleme mit der alten Heizung.";
      generate.mockResolvedValueOnce(partnerReply("Was ist los?"));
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
