import { and, eq, inArray, sql } from "drizzle-orm";
import { usingDatabase, type Transaction } from "./db/client";
import { categories, patterns, observations, patternSettings, profiles, sessions } from "./db/schema";
import type { Finding } from "./conversation/learning";

export async function catalogue(learner: string) {
  return usingDatabase(async (db) => {
    const categoryNames = await db.select({ name: categories.name }).from(categories).orderBy(categories.name);
    const lessons = await db
      .select({ category: categories.name, pattern: patterns.title })
      .from(patterns)
      .innerJoin(categories, eq(categories.id, patterns.categoryId))
      .orderBy(
        sql`(select max(s.ended_at) from learning_observations o join sessions s on s.id=o.session_id
        where o.pattern_id=${patterns.id} and s.learner_id=${learner}) desc nulls last`,
        patterns.title,
      )
      .limit(60);
    return { categories: categoryNames.map((c) => c.name), patterns: lessons };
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
  for (const item of [...findings].sort((a, b) => a.pattern.localeCompare(b.pattern))) {
    const patternId = await resolvePattern(tx, item);
    if (forgotten.some((f) => f.patternId === patternId && Date.parse(ended) <= Date.parse(f.forgottenBefore)))
      continue;
    await tx
      .insert(observations)
      .values({
        sessionId,
        patternId,
        turnIndex: item.turnIndex,
        outcome: item.outcome,
        evidence: item.said,
        correctionKey: item.correctionKey,
      })
      .onConflictDoNothing();
  }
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

export function learningHistory(learner: string) {
  return usingDatabase((db) =>
    db
      .select({
        patternId: patterns.id,
        title: patterns.title,
        category: categories.name,
        sessionId: sessions.id,
        date: sessions.endedAt,
        turn: observations.turnIndex,
        evidence: observations.evidence,
        outcome: observations.outcome,
      })
      .from(observations)
      .innerJoin(sessions, eq(sessions.id, observations.sessionId))
      .innerJoin(patterns, eq(patterns.id, observations.patternId))
      .innerJoin(categories, eq(categories.id, patterns.categoryId))
      .where(eq(sessions.learnerId, learner))
      .orderBy(sessions.endedAt, sessions.id, observations.turnIndex),
  );
}
