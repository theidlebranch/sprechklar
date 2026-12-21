import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { RecallResultSchema } from "../lib/recall";
import { Ability, GrammarObservation } from "./conversation/report";
import { defaultWeeklyGoal, LearnerProfile } from "../lib/schemas/profile";
import { z } from "zod";
import { expressionEvidence } from "../lib/guidance";
import { tokens, usage } from "../lib/essentials";
import { SessionSpec } from "../lib/schemas/session";
import { resolveLearnerId } from "./access";
import { usingDatabase, type Database } from "./db/client";
import { profiles, sessions, sessionAnalytics, turns } from "./db/schema";

const days = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" });
const messages = z.array(z.object({
  mode: z.enum(["typed", "spoken", "mixed"]).nullable(), edits: z.int().nullable(), hints: z.int().nullable(),
  delay: z.number().nullable(),
  fallback: z.boolean().nullable(), index: z.int(), speaker: z.enum(["partner", "learner"]), text: z.string(),
}));
const findings = z.object({
  abilities: z.array(Ability).optional(),
  grammar: z.array(GrammarObservation).optional(),
  mistakes: z.array(z.object({ turnIndex: z.int(), said: z.string(), better: z.string() })),
});
export async function learnerActivity(db: Database, learner: string) {
  // Aggregate per session before crossing the database boundary. Never count the partner
  // or match a phrase across separate submissions. Retain numeric activity after erasure.
  const rows = await db.select({
    activeMs: sessions.activeMs, id: sessions.id, spec: sessions.spec, start: sessions.startedAt, end: sessions.endedAt,
    deleted: sessions.transcriptDeletedAt, count: sql<number>`coalesce((${sessionAnalytics.metrics}->>'learnerTurns')::int,0)`,
    analysis: sessionAnalytics.analysis,
    recall: sql<unknown>`${sessionAnalytics.metrics}->'recall'`,
    lines: sql<unknown>`coalesce(json_agg(json_build_object(
      'mode', ${turns.inputMode}, 'edits', ${turns.editDistance}, 'hints', ${turns.hintTierUsed},
      'delay', extract(epoch from (${turns.speechStartedAt} - ${turns.partnerTtsEndedAt})),
      'fallback', ${turns.usedEnglishFallback}, 'index', ${turns.index}, 'speaker', ${turns.speaker}, 'text', ${turns.text}
    ) order by ${turns.index}) filter (where ${turns.index} is not null), '[]'::json)`,
  }).from(sessions)
    .leftJoin(sessionAnalytics, eq(sessionAnalytics.sessionId, sessions.id))
    // Keep the activity row even if every learner turn is disputed. Filter before
    // aggregating so no disputed wording is used for vocabulary or guidance.
    .leftJoin(turns, and(eq(turns.sessionId, sessions.id), isNull(sessions.transcriptDeletedAt), eq(turns.disputed, false)))
    .where(and(eq(sessions.learnerId, learner), isNotNull(sessions.endedAt)))
    .groupBy(sessions.id, sessionAnalytics.sessionId)
    .orderBy(desc(sessions.endedAt), desc(sessions.id));
  return rows.flatMap(row => {
    const dialogue = messages.parse(row.lines);
    const trusted = dialogue.filter(turn => turn.speaker === "learner");
    const lines = trusted.map(turn => turn.text);
    if (!row.end || (!lines.length && !row.count)) return [];
    const spec = SessionSpec.parse(row.spec);
    const analysis = row.analysis === null || row.deleted ? null : findings.parse(row.analysis);
    const end = new Date(row.end);
    const lengths = lines.map(line => tokens(line).length);
    const delays = trusted.flatMap(t => t.delay !== null && t.delay >= 0 ? [t.delay] : []);
    const modes = trusted.length && trusted.every(t => t.mode);
    return [{
      activeMs: row.activeMs,
      abilities: analysis?.abilities?.filter(a => trusted.some(t => t.index === a.turnIndex && t.text.includes(a.said))).map(a => a.id) ?? [],
      stats: {
        average: lengths.length ? lengths.reduce((a,b) => a+b, 0) / lengths.length : null,
        longest: lengths.length ? Math.max(...lengths) : null,
        latency: delays.length ? delays.reduce((a,b) => a+b, 0) / delays.length : null,
        spoken: modes ? trusted.filter(t => t.mode !== "typed").length : null,
        typed: modes ? trusted.filter(t => t.mode === "typed").length : null,
        corrections: trusted.some(t => t.edits !== null) ? trusted.filter(t => t.edits).length : null,
        hints: trusted.length && trusted.every(t => t.hints !== null) ? trusted.filter(t => t.hints).length : null,
        english: trusted.length && trusted.every(t => t.fallback !== null) ? trusted.filter(t => t.fallback).length : null,
      },
      hasTrustedTurns: lines.length > 0,
      transcriptDeleted: !!row.deleted && !!spec.lesson,
      focus: spec.targetWords[0], open: spec.open,
      recall: row.deleted || !lines.length ? undefined : z.array(RecallResultSchema).nullish().parse(row.recall) ?? undefined,
      grammar: analysis?.grammar?.filter(g => dialogue.some(t =>
        t.speaker === "learner" && t.index === g.turnIndex && t.text.includes(g.said))),
      id: row.id, level: spec.lesson?.level, grammarId: spec.grammarId, unit: spec.unit, scenario: spec.scenario, day: days.format(end),
      title: spec.lesson?.scenarioTitle ?? spec.scenario, hasReport: !row.deleted && !!spec.lesson,
      minutes: Math.max(0, end.getTime() - Date.parse(row.start)) / 60_000,
      fallbackWords: analysis?.mistakes.filter(m => dialogue.some(t =>
        t.fallback && t.speaker === "learner" && t.index === m.turnIndex && t.text.includes(m.said)))
        .map(m => m.better) ?? [],
      ...usage(lines),
      evidence: expressionEvidence(dialogue, analysis?.mistakes ?? []),
    }];
  });
}

export async function getActivity() {
  const learner = await resolveLearnerId();
  try {
    return await usingDatabase(async db => {
      const [[row], sessions] = await Promise.all([
        db.select({ profile: profiles.profile }).from(profiles).where(eq(profiles.id, learner)),
        learnerActivity(db, learner),
      ]);
      const { reportMode = "Simple", personalWords = [], weeklyGoal = defaultWeeklyGoal, dismissedPractice: dismissed = [], savedConversations: saved = [] } = LearnerProfile
        .pick({ reportMode: true, personalWords: true, weeklyGoal: true, dismissedPractice: true, savedConversations: true }).parse(row?.profile ?? {});
      return { reportMode, personalWords, weeklyGoal, sessions, dismissed, saved, today: days.format(new Date()) };
    });
  } catch {
    return null;
  }
}
