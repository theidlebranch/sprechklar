import * as Sentry from "@sentry/nextjs";
import { and, eq, gte, isNotNull, or, sql, sum } from "drizzle-orm";
import { OPENROUTER_BASE_URL } from "../lib/settings/model-options";
import { resolveLearnerId } from "./access";
import type { CallDetails, Usage } from "./conversation/model";
import { usingDatabase } from "./db/client";
import { modelUsage as events } from "./db/schema";

const operations = {
  reply: "Chat replies",
  goals: "Goal checks",
  simplify: "Simplified replies",
  report: "Session feedback & memory",
  recheck: "Correction rechecks",
  test: "Model tests",
};
export type Operation = keyof typeof operations;

export type UsageContext = { sessionId?: string; requestId?: string };

export function recordUsage(learnerId: string, base: string | undefined, model: string | undefined,
  operation: Operation, { sessionId, requestId = crypto.randomUUID() }: UsageContext = {}) {
  // Generation runs after the session reservation transaction has closed.
  return async (usage: Usage, details: CallDetails) => {
    if (!model) return;
    const routed = base === OPENROUTER_BASE_URL;
    const provider = routed ? (model.includes("/") ? model.split("/")[0]! : "OpenRouter") : "Compatible endpoint";
    try {
      await usingDatabase(db => db.insert(events).values({
        learnerId, operation, provider, model, sessionId, requestId, ...details,
        reasoningTokens: usage.completion_tokens_details?.reasoning_tokens,
        costUsd: routed ? usage.cost?.toString() : undefined,
        input: usage.prompt_tokens, output: usage.completion_tokens,
        cached: usage.prompt_tokens_details?.cached_tokens ?? usage.prompt_cache_hit_tokens,
      }).onConflictDoNothing());
    } catch {
      Sentry.logger.warn("Model usage write failed");
      console.warn("Could not save model usage.");
    }
  };
}

export const periods = [7, 30, 90] as const;
export async function getMetrics() {
  const learner = await resolveLearnerId();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - Math.max(...periods) + 1);
  const day = sql<string>`to_char(${events.recordedAt} at time zone 'Europe/Berlin', 'YYYY-MM-DD')`;
  const { operation, provider, model } = events;
  const since = sql`${start.toISOString().slice(0, 10)}::date::timestamp at time zone 'Europe/Berlin'`;
  const rows = await usingDatabase(db => db.select({
    day, operation, provider, model,
    calls: sql<number>`count(*)::int`,
    durations: sql<number[]>`array_remove(array_agg(${events.durationMs}), null)`,
    input: sum(events.input), output: sum(events.output), cached: sum(events.cached),
  }).from(events).where(and(
    eq(events.learnerId, learner), gte(events.recordedAt, since),
    or(isNotNull(events.input), isNotNull(events.output)),
  ))
    .groupBy(day, operation, provider, model));
  return { today, periods, rows: rows.map(row => ({
    ...row, operation: operations[row.operation as Operation] ?? row.operation,
    input: Number(row.input), output: Number(row.output), cached: row.cached === null ? null : Number(row.cached),
  })) };
}
