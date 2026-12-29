import { and, eq, isNull, notInArray } from "drizzle-orm";
import { Feedback, Correction } from "../../lib/schemas/feedback";
import { SkillId } from "../../lib/memory-v1/skills";
import { buildMemory } from "../../lib/memory-v1/scoring";
import type { Database, Transaction } from "../db/client";
import {
  categories, memoryObservations as attempts, memoryPublications as publications,
  memoryWords as words, observations, patterns, sessions, sessionAnalytics, turns,
} from "../db/schema";
import { reportLearningFailure } from "../monitoring";
import { PracticeError } from "../errors";
import { LessonSession, type Generate } from "../conversation/engine";
import { correctionKey } from "../conversation/correction-key";
import { related } from "../conversation/feedback";
import { generateMemoryReport, readMemoryReport } from "../conversation/memory-report";
import { boundaries, fingerprint, installed, legacyRejections, lockProfile, normalize } from "./boundaries";
import { classifyLegacy, legacyTargets } from "./legacy";

type Validated = NonNullable<ReturnType<typeof readMemoryReport>>;
type Batch = Pick<Validated, "observations" | "words">;
const stale = () => new PracticeError(409, "REPORT_CHANGED", "Session evidence has changed. Refresh and retry.");

// Preserve the original report's eligibility decisions across empty replays.
export function eligibleCorrections(batch: Batch) {
  return [...batch.observations, ...batch.words].flatMap(item =>
    "correctionKey" in item ? [fingerprint(item)] : []);
}

async function snapshot(tx: Transaction, learner: string, id: string) {
  const [session] = await tx.select({ ended: sessions.endedAt, spec: sessions.spec }).from(sessions)
    .where(and(eq(sessions.id, id), eq(sessions.learnerId, learner), isNull(sessions.transcriptDeletedAt))).for("update");
  if (!session?.ended) throw new PracticeError(404, "SESSION_NOT_FOUND", "Completed session not found.");
  const [report] = await tx.select().from(sessionAnalytics).where(eq(sessionAnalytics.sessionId, id));
  if (report?.status !== "ready" || !report.analysis) throw stale();
  const feedback = Feedback.parse(report.feedback ?? {});
  const rows = await tx.select({ index: turns.index, text: turns.text, speaker: turns.speaker }).from(turns)
    .where(and(eq(turns.sessionId, id), eq(turns.disputed, false))).orderBy(turns.index);
  return { learner, id, ended: session.ended, spec: session.spec, revision: report.revision, feedback, rows,
    corrections: Correction.array().parse(report.analysis.mistakes) };
}
type Snapshot = Awaited<ReturnType<typeof snapshot>>;

// An accepted recheck can legitimately refer to a manually edited turn.
// Validate only this approved replacement, never the rest of the edited turn.
function accepted(item: Correction, text: string) {
  if (item.writingOnly) return;
  const ids = item.memory === undefined && item.lesson
    ? legacyTargets({ category: item.lesson.category, title: item.lesson.pattern }) : [item.memory];
  if (ids.length !== 1 || !ids[0]) return;
  const raw = JSON.stringify({ strength: null, focus: null, observations: [], mistakes: [{ ...item, memory: ids[0] }] });
  return readMemoryReport(raw, [{ index: item.turnIndex, speaker: "learner", text }], "", Feedback.parse({}));
}

async function insert(tx: Transaction, state: Snapshot, batch: Batch, includeAccepted = true) {
  const { learner, id: sessionId, feedback, rows, corrections } = state;
  const { blockAll, blocked } = await boundaries(tx, learner, state.ended);
  if (blockAll) return { grammar: 0, words: 0, withheld: true };
  const rejected = new Set(feedback.rejectedMemory);
  const rejectedLegacy = await legacyRejections(tx, rejected);
  const learnerTurns = new Map(rows.filter(r => r.speaker === "learner").map(r => [r.index, r.text]));
  const links = feedback.memoryEligible ?? (await tx.select({
    turnIndex: observations.turnIndex, quote: observations.evidence, correctionKey: observations.correctionKey,
  }).from(observations).where(eq(observations.sessionId, sessionId)))
    .filter(row => row.correctionKey).map(fingerprint);
  const eligible = new Set(links);
  const fixes = new Set(corrections.filter(c => !c.writingOnly).map(c => c.turnIndex + "/" + correctionKey(c)));
  const approved = includeAccepted ? feedback.accepted.flatMap(c => {
    const text = learnerTurns.get(c.turnIndex);
    return text ? accepted(c, text) ?? [] : [];
  }) : [];
  for (const data of includeAccepted ? approved : [batch]) {
    for (const key of eligibleCorrections(data)) eligible.add(key);
  }
  const grammar: (typeof attempts.$inferInsert)[] = [];
  const vocabulary: (typeof words.$inferInsert)[] = [];
  const used = new Set<string>();
  for (const data of [...approved, batch]) {
    const items = [...data.observations, ...data.words.map(w => ({ ...w, skillId: "word" as const, outcome: "mistake" as const }))];
    for (const item of items) {
      const { turnIndex, quote, skillId, outcome } = item;
      // Old vocabulary patterns had no skill IDs. A surviving legacy link
      // proves this word belonged to a different, retained pattern.
      const retainedWord = skillId === "word" && !feedback.memoryEligible && eligible.has(fingerprint(item));
      if ((blocked.has(skillId) && !retainedWord) || rejected.has(fingerprint(item)) || rejectedLegacy(item)) continue;
      if (!learnerTurns.get(turnIndex)?.includes(quote) || !normalize(quote)) throw stale();
      const source = { turnIndex, said: quote };
      if (outcome === "mistake") {
        const key = turnIndex + "/" + item.correctionKey;
        if (!fixes.has(key) || !eligible.has(fingerprint(item)) ||
          correctionKey({ ...source, better: item.correction }) !== item.correctionKey ||
          normalize(quote) === normalize(item.correction) || used.has(key)) continue;
        used.add(key);
        if (skillId === "word") {
          vocabulary.push({ sessionId, turnIndex, quote, correction: item.correction, correctionKey: item.correctionKey });
          continue;
        }
      } else if (feedback.edited.includes(turnIndex) || feedback.dismissed.some(c => related(c, source))) continue;
      grammar.push({ sessionId, turnIndex, quote, normalized: normalize(quote), skillId: SkillId.parse(skillId), outcome,
        ...(outcome === "mistake" && { correction: item.correction, correctionKey: item.correctionKey }) });
    }
  }
  // One quote within a skill is one attempt. On conflicting legacy imports
  // prefer a linked repair, then a prompted use, over an independent claim.
  const rank = { mistake: 0, prompted: 1, correct: 2 };
  grammar.sort((a,b) => rank[a.outcome] - rank[b.outcome]);
  const saved = grammar.length ? await tx.insert(attempts).values(grammar).onConflictDoNothing().returning({ id: attempts.id }) : [];
  const savedWords = vocabulary.length ? await tx.insert(words).values(vocabulary).onConflictDoNothing().returning({ id: words.id }) : [];
  return { grammar: saved.length, words: savedWords.length, withheld: false };
}

async function replace(tx: Transaction, state: Snapshot, source: "legacy" | "report", batch: Batch) {
  const sessionId = state.id;
  await lockProfile(tx, state.learner);
  const marker = { source, revision: state.revision };
  await tx.insert(publications).values({ sessionId, ...marker })
    .onConflictDoUpdate({ target: publications.sessionId, set: marker });
  await tx.delete(attempts).where(eq(attempts.sessionId, sessionId));
  await tx.delete(words).where(eq(words.sessionId, sessionId));
  return insert(tx, state, batch);
}

// The caller commits both lists or rolls the whole replacement back.
export async function publishV1(tx: Transaction, learner: string, id: string, revision: number, result: Validated) {
  const state = await snapshot(tx, learner, id);
  if (state.revision !== revision) throw stale();
  return replace(tx, state, "report", result);
}

// No model, no mutation of the report. An older importer cannot replace a v1 publication.
export async function importLegacySession(db: Database, learner: string, id: string) {
  return db.transaction(async tx => {
    const state = await snapshot(tx, learner, id);
    const [existing] = await tx.select().from(publications).where(eq(publications.sessionId, id));
    if (existing?.source === "report") return { skipped: true as const };
    const previous = await tx.select({ title: patterns.title, category: categories.name, turnIndex: observations.turnIndex,
      correctionKey: observations.correctionKey, evidence: observations.evidence, outcome: observations.outcome })
      .from(observations).innerJoin(patterns, eq(patterns.id, observations.patternId))
      .innerJoin(categories, eq(categories.id, patterns.categoryId)).where(eq(observations.sessionId, id))
      .orderBy(observations.turnIndex, patterns.title, observations.evidence, observations.correctionKey);
    const { review, ...payload } = classifyLegacy(previous, state.corrections);
    const raw = JSON.stringify({ ...payload, strength: null, focus: null });
    const batch = readMemoryReport(raw, state.rows, "", state.feedback);
    if (!batch) throw stale();
    return { skipped: false as const, review, issues: batch.issues, ...await replace(tx, state, "legacy", batch) };
  });
}

// Explicit historical reprocessing uses an injected report adapter and never
// replaces the saved report. The transaction closes before calling the adapter.
export async function reprocessSession(db: Database, learner: string, id: string, generate: Generate) {
  const state = await db.transaction(async tx => {
    const saved = await snapshot(tx, learner, id);
    if ((await boundaries(tx, learner, saved.ended)).blockAll) return null;
    return saved;
  });
  if (!state) return { grammar: 0, words: 0, withheld: true };
  const result = await generateMemoryReport(generate, LessonSession.parse(state.spec), state.rows, state.feedback);
  if (!result || result.analysis.memoryIncomplete) throw new PracticeError(422, "MEMORY_INCOMPLETE", "No complete evidence set to save.");
  return db.transaction(tx => publishV1(tx, learner, id, state.revision, result));
}

async function retained(tx: Transaction, learner: string) {
  const owner = and(eq(sessions.learnerId, learner), isNull(sessions.transcriptDeletedAt));
  const grammar = await tx.select({ example: attempts, date: sessions.endedAt }).from(attempts)
    .innerJoin(sessions, eq(sessions.id, attempts.sessionId)).where(owner)
    .orderBy(sessions.endedAt, attempts.sessionId, attempts.turnIndex, attempts.normalized);
  const vocabulary = await tx.select({ example: words, date: sessions.endedAt }).from(words)
    .innerJoin(sessions, eq(sessions.id, words.sessionId)).where(owner)
    .orderBy(sessions.endedAt, words.sessionId, words.turnIndex, words.correctionKey);
  return { ...buildMemory(grammar.map(({ example, date }) => ({
    id: example.id, sessionId: example.sessionId, quote: example.quote, outcome: example.outcome,
    skillId: SkillId.parse(example.skillId), turn: example.turnIndex, date: new Date(date!).toISOString(),
    correction: example.correction ?? undefined,
  }))), words: vocabulary.reverse().map(({ example, date }) => ({ id: example.id, sessionId: example.sessionId,
    turn: example.turnIndex, quote: example.quote, correction: example.correction, date: new Date(date!).toISOString() })) };
}

const snapshotOptions = { isolationLevel: "repeatable read", accessMode: "read only" } as const;

export function readMemory(db: Database, learner: string) {
  return db.transaction(tx => retained(tx, learner), snapshotOptions);
}

// A published session must never fall back to its archived examples after rejection or forgetting.
export function exportMemory(db: Database, learner: string) {
  return db.transaction(async tx => {
    const ready = await installed(tx);
    const archive = await tx.select({
      observationId: observations.id, patternId: patterns.id, title: patterns.title, category: categories.name,
      sessionId: sessions.id, date: sessions.endedAt, turn: observations.turnIndex,
      evidence: observations.evidence, outcome: observations.outcome,
    }).from(observations).innerJoin(sessions, eq(sessions.id, observations.sessionId))
      .innerJoin(patterns, eq(patterns.id, observations.patternId))
      .innerJoin(categories, eq(categories.id, patterns.categoryId))
      .where(and(eq(sessions.learnerId, learner), isNull(sessions.transcriptDeletedAt),
        ready ? notInArray(sessions.id, tx.select({ id: publications.sessionId }).from(publications)) : undefined))
      .orderBy(sessions.endedAt, sessions.id, observations.turnIndex);
    if (!ready) return { version: 1 as const, observations: archive };
    const { rows, words } = await retained(tx, learner);
    return { version: 2 as const, observations: rows.flatMap(row =>
      row.evidence.map(example => ({ ...example, title: row.skill.title }))), words, archive };
  }, snapshotOptions);
}

// Called in the same transaction as the report mutation, after its revision
// advances. Transcript and session removal also cascade through foreign keys.
export async function syncFeedback(tx: Transaction, learner: string, id: string,
  action: import("../../lib/schemas/feedback").FeedbackAction, suggestion?: Correction | null) {
  if (action.action === "reject" || action.action === "recheck" || action.action === "deleteSession") return;
  // Keep archived sources safe for export and any explicitly requested import.
  // This is deletion only. New evidence is written exclusively to the v1 tables.
  if (action.action !== "deleteTranscript") {
    const { turnIndex } = action;
    const source = and(eq(observations.sessionId, id), eq(observations.turnIndex, turnIndex));
    if (action.action === "edit" || action.action === "dispute") await tx.delete(observations).where(source);
    if (action.action === "dismiss") await tx.delete(observations).where(and(source, eq(observations.correctionKey, correctionKey(action))));
    if (action.action === "accept" && suggestion) {
      const items = await tx.select().from(observations).where(source);
      for (const item of items) {
        if (!item.correctionKey && related({ turnIndex, said: item.evidence }, suggestion))
          await tx.delete(observations).where(eq(observations.id, item.id));
      }
    }
  }
  if (!await installed(tx)) return;
  if (action.action === "deleteTranscript") {
    await tx.delete(publications).where(eq(publications.sessionId, id));
    return;
  }
  const [active] = await tx.select().from(publications).where(eq(publications.sessionId, id));
  if (!active) return;
  const { turnIndex } = action;
  if (action.action !== "accept") {
    for (const table of [attempts, words]) {
      await tx.delete(table).where(and(eq(table.sessionId, id), eq(table.turnIndex, turnIndex),
        action.action === "dismiss" ? eq(table.correctionKey, correctionKey(action)) : undefined));
    }
    return;
  }
  if (!suggestion) return;
  const state = await snapshot(tx, learner, id);
  await lockProfile(tx, learner);
  const uses = await tx.select().from(attempts).where(and(eq(attempts.sessionId, id),
    eq(attempts.turnIndex, turnIndex), isNull(attempts.correctionKey)));
  for (const row of uses) {
    if (related({ turnIndex, said: row.quote }, suggestion)) await tx.delete(attempts).where(eq(attempts.id, row.id));
  }
  const text = state.rows.find(t => t.index === turnIndex && t.speaker === "learner")?.text;
  const batch = text && accepted(suggestion, text);
  if (!batch) return;
  // Keep the accepted correction and removal of conflicting uses even if the
  // optional new Memory example cannot be saved.
  try {
    await tx.transaction(inner => insert(inner, state, batch, false));
  } catch (error) {
    reportLearningFailure("persistence", { attempted: 1 }, error);
    const [report] = await tx.select({ analysis: sessionAnalytics.analysis }).from(sessionAnalytics)
      .where(eq(sessionAnalytics.sessionId, id));
    if (report?.analysis) await tx.update(sessionAnalytics)
      .set({ analysis: { ...report.analysis, memoryIncomplete: true, memoryIssue: "storage" } })
      .where(eq(sessionAnalytics.sessionId, id));
  }
}
