import { reportLearningFailure } from "./monitoring";
import { and, eq, inArray, sql } from "drizzle-orm";
import { usingDatabase, type Transaction } from "./db/client";
import { categories, patterns, observations, patternSettings, profiles, sessionAnalytics, sessions } from "./db/schema";
import { tokens } from "../lib/essentials";
import { Feedback, Correction } from "../lib/schemas/feedback";
import { correctionKey, type Finding } from "./conversation/learning";

export async function catalogue(learner: string) {
  return usingDatabase(async (db) => {
    const practice = db.select({
      id: observations.patternId,
      latest: sql<string>`max(${sessions.endedAt})`.as("latest"),
      corrected: sql<boolean>`bool_or(${observations.outcome} = 'mistake')`.as("corrected"),
    }).from(observations)
      .innerJoin(sessions, eq(sessions.id, observations.sessionId))
      .where(eq(sessions.learnerId, learner))
      .groupBy(observations.patternId).as("practice");
    const lessons = await db
      .select({ category: categories.name, pattern: patterns.title, revisit: practice.corrected })
      .from(patterns)
      .innerJoin(categories, eq(categories.id, patterns.categoryId))
      .leftJoin(practice, eq(practice.id, patterns.id))
      .orderBy(sql`${practice.latest} desc nulls last`, patterns.title)
      .limit(60);
    return { patterns: lessons };
  });
}

async function resolvePattern(tx: Transaction, item: Finding) {
  const match = sql`lower(trim(${patterns.title})) = lower(${item.pattern})`;
  const [existing] = await tx.select().from(patterns).where(match);
  if (existing) return existing.id;
  await tx
    .insert(categories)
    .values({ name: item.category, description: "German practice in " + item.category.toLowerCase() })
    .onConflictDoNothing();
  const [category] = await tx
    .select()
    .from(categories)
    .where(sql`lower(trim(${categories.name})) = lower(${item.category})`);
  if (!category) throw new Error("Missing learning category");
  await tx
    .insert(patterns)
    .values({
      title: item.pattern,
      categoryId: category.id,
      description: "Practise " + item.pattern.toLowerCase() + " in conversation.",
    })
    .onConflictDoNothing();
  const [pattern] = await tx.select().from(patterns).where(match);
  if (!pattern) throw new Error("Missing learning pattern");
  return pattern.id;
}

// Serialize publication and forgetting for one learner, including reports already in flight.
async function lockMemory(tx: Transaction, learner: string) {
  const [profile] = await tx
    .select({ reset: profiles.memoryResetAt })
    .from(profiles)
    .where(eq(profiles.id, learner))
    .for("update");
  return profile?.reset;
}
export async function publishMemory(
  tx: Transaction,
  learner: string,
  sessionId: string,
  ended: string,
  findings: Finding[],
  mode: "replace" | "append" = "replace",
) {
  const reset = await lockMemory(tx, learner);
  if (reset && Date.parse(ended) <= Date.parse(reset)) return;
  const forgotten = await tx.select().from(patternSettings).where(eq(patternSettings.learnerId, learner));
  if (mode === "replace") await tx.delete(observations).where(eq(observations.sessionId, sessionId));
  const groups = Map.groupBy(findings, item => item.pattern);
  const titles = Array.from(groups.keys()).sort();
  const save = (batch: string[]) => tx.transaction(async inner => {
    const rows: (typeof observations.$inferInsert)[] = [];
    const known = new Map<string, string>();
    if (batch.length > 1) {
      const existing = await inner.select({ title: patterns.title, id: patterns.id })
        .from(patterns).where(inArray(patterns.title, batch));
      for (const pattern of existing) known.set(pattern.title, pattern.id);
    }
    for (const title of batch) {
      const items = groups.get(title)!;
      // Preserve case-insensitive lookup and creation for any misses.
      const patternId = known.get(title) ?? await resolvePattern(inner, items[0]!);
      if (forgotten.some(f => f.patternId === patternId && Date.parse(ended) <= Date.parse(f.forgottenBefore))) continue;
      for (const item of items) rows.push({
        sessionId, patternId, turnIndex: item.turnIndex, outcome: item.outcome,
        evidence: item.said, correctionKey: item.correctionKey,
      });
    }
    if (rows.length) await inner.insert(observations).values(rows).onConflictDoNothing();
  });

  if (!titles.length) return 0;
  try {
    await save(titles);
    return 0;
  } catch (error) {
    if (mode === "append" || titles.length === 1) throw error;
    // The savepoint rolled back. Isolate bad patterns so valid evidence survives.
  }
  let failed = 0;
  for (const title of titles) {
    const items = groups.get(title)!;
    try {
      await save([title]);
    } catch (error) {
      failed += items.length;
      reportLearningFailure("persistence", { attempted: items.length }, error);
    }
  }
  return failed;
}

export function forgetMemory(learner: string, patternId?: string) {
  return usingDatabase((db) =>
    db.transaction(async (tx) => {
      await lockMemory(tx, learner);
      const now = new Date().toISOString();
      const owned = tx.select({ id: sessions.id }).from(sessions).where(eq(sessions.learnerId, learner));
      await tx
        .delete(observations)
        .where(
          and(inArray(observations.sessionId, owned), patternId ? eq(observations.patternId, patternId) : undefined),
        );
      if (patternId) {
        await tx
          .insert(patternSettings)
          .values({ learnerId: learner, patternId, forgottenBefore: now })
          .onConflictDoUpdate({
            target: [patternSettings.learnerId, patternSettings.patternId],
            set: { forgottenBefore: now },
          });
      } else {
        await tx.update(profiles).set({ memoryResetAt: now }).where(eq(profiles.id, learner));
        await tx.delete(patternSettings).where(eq(patternSettings.learnerId, learner));
      }
    }),
  );
}

export async function learningHistory(learner: string, includeCorrections = false) {
  const rows = await usingDatabase((db) =>
    db
      .select({
        patternId: patterns.id,
        title: patterns.title,
        category: categories.name,
        sessionId: sessions.id,
        date: sessions.endedAt,
        ...(includeCorrections ? {
          conversation: sql<string | null>`${sessions.spec} #>> '{lesson,scenarioTitle}'`,
        } : {}),
        turn: observations.turnIndex,
        evidence: observations.evidence,
        outcome: observations.outcome,
        key: observations.correctionKey,
        mistakes: includeCorrections ? sql<unknown>`case when ${observations.correctionKey} is not null
          then (select ${sessionAnalytics.analysis}->'mistakes' from ${sessionAnalytics}
            where ${sessionAnalytics.sessionId} = ${sessions.id}) end` : sql<unknown>`null`,
      })
      .from(observations)
      .innerJoin(sessions, eq(sessions.id, observations.sessionId))
      .innerJoin(patterns, eq(patterns.id, observations.patternId))
      .innerJoin(categories, eq(categories.id, patterns.categoryId))
      .where(eq(sessions.learnerId, learner))
      .orderBy(sessions.endedAt, sessions.id, observations.turnIndex),
  );
  return rows.map(({key, mistakes, ...row}) => {
    if (!includeCorrections || !key || !mistakes) return {...row, correction: undefined};
    const match = Correction.array().parse(mistakes).find(item =>
      item.turnIndex === row.turn && item.said === row.evidence && correctionKey(item) === key);
    return {...row, correction: match && {better: match.better, explanation: match.explanation}};
  });
}

// An unassigned correction cannot be matched reliably to a forgotten topic.
// Respect the latest forget boundary even when only one topic was forgotten.
export async function reportCorrections(learner: string, history: Awaited<ReturnType<typeof learningHistory>>) {
  const seen = new Set(history.map(row => JSON.stringify([row.sessionId, row.turn, row.correction && correctionKey({said: row.evidence, better: row.correction.better})])));
  const reports = await usingDatabase(db => db.select({
    sessionId: sessions.id, date: sessions.endedAt, feedback: sessionAnalytics.feedback,
    mistakes: sql<unknown>`(select coalesce(json_agg(m), '[]'::json)
      from jsonb_array_elements(${sessionAnalytics.analysis}->'mistakes') m
      join turns t on t.session_id = ${sessions.id} and t.idx::text = m->>'turnIndex'
      where t.speaker = 'learner' and not t.disputed and strpos(t.sent_text, m->>'said') > 0)`,
  }).from(sessions)
    .innerJoin(profiles, eq(profiles.id, sessions.learnerId))
    .innerJoin(sessionAnalytics, eq(sessionAnalytics.sessionId, sessions.id))
    .where(and(eq(sessions.learnerId, learner), eq(sessionAnalytics.status, "ready"),
      sql`${sessions.transcriptDeletedAt} is null and ${sessions.endedAt} > greatest(
        '-infinity'::timestamptz, ${profiles.memoryResetAt},
        (select max(${patternSettings.forgottenBefore}) from ${patternSettings}
          where ${patternSettings.learnerId} = ${learner}))`))
    .orderBy(sql`${sessions.endedAt} desc`));
  return reports.flatMap(report => {
    const feedback = Feedback.parse(report.feedback ?? {});
    return Correction.array().parse(report.mistakes).flatMap(item => {
      const key = correctionKey(item);
      const id = JSON.stringify([report.sessionId, item.turnIndex, key]);
      if (seen.has(id) || item.writingOnly || tokens(item.said).join(" ") === tokens(item.better).join(" ") ||
          feedback.dismissed.some(d => d.turnIndex === item.turnIndex && correctionKey(d) === key)) return [];
      seen.add(id);
      return [{ ...item, id, sessionId: report.sessionId, date: report.date! }];
    });
  });
}
