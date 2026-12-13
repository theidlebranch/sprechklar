import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { usage } from "../lib/essentials";
import { SessionSpec } from "../lib/schemas/session";
import { resolveLearnerId } from "./access";
import { usingDatabase, type Database } from "./db/client";
import { sessions, sessionAnalytics, turns } from "./db/schema";

const days = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" });
const messages = z.array(z.string());
export async function learnerActivity(db: Database, learner: string) {
  // Aggregate per session before crossing the database boundary. Never count the partner
  // or match a phrase across separate submissions. Retain numeric activity after erasure.
  const rows = await db.select({
    id: sessions.id, spec: sessions.spec, start: sessions.startedAt, end: sessions.endedAt,
    deleted: sessions.transcriptDeletedAt, count: sql<number>`coalesce((${sessionAnalytics.metrics}->>'learnerTurns')::int,0)`,
    lines: sql<unknown>`coalesce(json_agg(coalesce(${turns.text}, ${turns.rawTranscript})) filter (where ${turns.index} is not null), '[]'::json)`,
  }).from(sessions)
    .leftJoin(sessionAnalytics, eq(sessionAnalytics.sessionId, sessions.id))
    .leftJoin(turns, and(eq(turns.sessionId, sessions.id), eq(turns.speaker, "learner"), isNull(sessions.transcriptDeletedAt)))
    .where(and(eq(sessions.learnerId, learner), isNotNull(sessions.endedAt)))
    .groupBy(sessions.id, sessionAnalytics.sessionId)
    .orderBy(desc(sessions.endedAt), desc(sessions.id));
  return rows.flatMap(row => {
    const lines = messages.parse(row.lines);
    if (!row.end || (!lines.length && !row.count)) return [];
    const spec = SessionSpec.parse(row.spec);
    const end = new Date(row.end);
    return [{
      id: row.id, unit: spec.unit, scenario: spec.scenario, day: days.format(end),
      title: spec.lesson?.scenarioTitle ?? spec.scenario, hasReport: !row.deleted && !!spec.lesson,
      minutes: Math.max(0, end.getTime() - Date.parse(row.start)) / 60_000,
      ...usage(lines),
    }];
  });
}

export async function getActivity() {
  const learner = await resolveLearnerId();
  try {
    return { sessions: await usingDatabase(db => learnerActivity(db, learner)), today: days.format(new Date()) };
  } catch {
    return null;
  }
}
