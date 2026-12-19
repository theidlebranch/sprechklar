import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { tokens } from "../../lib/essentials";
import { LearnerProfile } from "../../lib/schemas/profile";
import type { Transaction } from "../db/client";
import { observations, patterns, profiles, sessions, turns } from "../db/schema";

type Measurement = Pick<typeof turns.$inferSelect, "text" | "speakingMs" | "responseLatencyMs">;

export function summarize(rows: Measurement[]) {
  const speech = rows.flatMap(row => row.speakingMs ?? []);
  const delays = rows.flatMap(row => row.responseLatencyMs ?? []);
  const sum = (values: number[]) => values.reduce((a,b) => a+b, 0);
  return {
    speaking: speech.length ? sum(speech) / 1000 : null,
    words: rows.length ? sum(rows.map(row => tokens(row.text ?? "").length)) / rows.length : null,
    latency: delays.length ? sum(delays) / delays.length / 1000 : null,
  };
}

const comparisonLimit = 5;

export async function reportDetail(tx: Transaction, learner: string, id: string, ended: string, rows: (typeof turns.$inferSelect)[]) {
  const [profile] = await tx.select({ data: profiles.profile }).from(profiles).where(eq(profiles.id, learner));
  const mode = LearnerProfile.pick({ reportMode: true }).parse(profile?.data ?? {}).reportMode ?? "Simple";
  const trusted = rows.filter(r => r.speaker === "learner" && !r.disputed);
  const measurements = trusted.map(({index, inputMode, text, responseLatencyMs, editDistance, hintTierUsed}) =>
    ({index, inputMode, words: tokens(text ?? "").length, responseLatencyMs, editDistance, hintTierUsed}));
  const current = summarize(trusted);
  const eligible = and(eq(sessions.learnerId, learner), isNull(sessions.transcriptDeletedAt),
    eq(turns.speaker, "learner"), eq(turns.disputed, false));
  const earlier = and(eligible, lt(sessions.endedAt, ended));
  const recent = tx.select({id: sessions.id}).from(sessions).innerJoin(turns, eq(turns.sessionId, sessions.id))
    .where(earlier).groupBy(sessions.id).orderBy(desc(sessions.endedAt), desc(sessions.id)).limit(comparisonLimit);
  const history = trusted.length ? await tx.select({id: sessions.id, text: turns.text, speakingMs: turns.speakingMs,
    responseLatencyMs: turns.responseLatencyMs}).from(sessions).innerJoin(turns, eq(turns.sessionId, sessions.id))
    .where(and(eligible, inArray(sessions.id, recent))).orderBy(sessions.endedAt, sessions.id) : [];
  const previous = Array.from(Map.groupBy(history, row => row.id).values(), summarize);
  const evidence = trusted.length ? await tx.select({
    title: patterns.title, turnIndex: observations.turnIndex, said: observations.evidence,
    outcome: observations.outcome, key: observations.correctionKey,
    improved: sql<boolean>`exists (
      select 1 from learning_observations o join sessions s on s.id=o.session_id
      join turns t on t.session_id=s.id and t.idx=o.turn_index
      where s.learner_id=${learner} and s.ended_at < ${ended} and s.transcript_deleted_at is null
      and not t.disputed and o.pattern_id=${patterns.id} and o.outcome='mistake'
    )`,
  }).from(observations).innerJoin(patterns, eq(patterns.id, observations.patternId))
    .innerJoin(sessions, eq(sessions.id, observations.sessionId))
    .innerJoin(turns, and(eq(turns.sessionId, observations.sessionId), eq(turns.index, observations.turnIndex)))
    .where(and(eligible, eq(sessions.id, id))).orderBy(turns.index, patterns.title) : [];
  return { mode, measurements, current, previous, evidence };
}
