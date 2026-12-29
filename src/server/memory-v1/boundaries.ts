import { createHash } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { Feedback } from "../../lib/schemas/feedback";
import { SkillId } from "../../lib/memory-v1/skills";
import type { Transaction } from "../db/client";
import {
  categories, learnerSkillSettings as settings, memoryObservations as attempts, memoryPublications as publications,
  memoryWords as words, observations, patterns, patternSettings, profiles, sessionAnalytics, sessions,
} from "../db/schema";
import { PracticeError } from "../errors";
import { legacyTargets, type Target } from "./legacy";

export const normalize = (quote: string) => quote.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

type Source = { turnIndex: number; skillId?: Target; quote: string; correctionKey?: string | null };
export function fingerprint(row: Source) {
  // The key stays stable across replacement UUIDs and correction reclassification.
  const key = row.correctionKey ?? [row.skillId, normalize(row.quote)];
  return createHash("sha256").update(JSON.stringify(["v1", row.turnIndex, key])).digest("hex");
}

// Avoid querying missing tables on installations awaiting migration 0012.
export async function installed(tx: Transaction) {
  const result = await tx.execute(sql`select
    to_regclass('public.memory_publications') is not null and
    to_regclass('public.memory_observations') is not null and
    to_regclass('public.memory_words') is not null and
    to_regclass('public.learner_skill_settings') is not null as enabled`);
  return result.rows[0]?.enabled === true;
}

export async function lockProfile(tx: Transaction, learner: string) {
  const [profile] = await tx.select({ reset: profiles.memoryResetAt }).from(profiles)
    .where(eq(profiles.id, learner)).for("update");
  if (!profile) throw new PracticeError(404, "PROFILE_NOT_FOUND", "Profile not found.");
  return profile;
}

export async function boundaries(tx: Transaction, learner: string, ended: string) {
  const { reset } = await lockProfile(tx, learner);
  const old = await tx.select({ title: patterns.title, category: categories.name, before: patternSettings.forgottenBefore })
    .from(patternSettings).innerJoin(patterns, eq(patterns.id, patternSettings.patternId))
    .innerJoin(categories, eq(categories.id, patterns.categoryId)).where(eq(patternSettings.learnerId, learner));
  const recent = await tx.select().from(settings).where(eq(settings.learnerId, learner));
  const blocked = new Set<Target>();
  let blockAll = !!reset && Date.parse(ended) <= Date.parse(reset);
  for (const item of old) {
    if (Date.parse(ended) > Date.parse(item.before)) continue;
    const ids = legacyTargets(item);
    if (!ids.length) blockAll = true; // An unmappable forget must not silently revive a skill.
    for (const id of ids) blocked.add(id);
  }
  for (const item of recent) if (Date.parse(ended) <= Date.parse(item.forgottenBefore)) blocked.add(item.skillId);
  return { blockAll, blocked };
}

const owned = (tx: Transaction, learner: string) =>
  tx.select({ id: sessions.id }).from(sessions).where(eq(sessions.learnerId, learner));

// Keep the profile reset even on installations awaiting migration 0012.
export async function forgetAll(tx: Transaction, learner: string) {
  await lockProfile(tx, learner);
  await tx.update(profiles).set({ memoryResetAt: new Date().toISOString() }).where(eq(profiles.id, learner));
  await tx.delete(observations).where(inArray(observations.sessionId, owned(tx, learner)));
  await tx.delete(patternSettings).where(eq(patternSettings.learnerId, learner));
  if (await installed(tx)) {
    await tx.delete(publications).where(inArray(publications.sessionId, owned(tx, learner)));
    await tx.delete(settings).where(eq(settings.learnerId, learner));
  }
}

export async function forgetSkill(tx: Transaction, learner: string, skillId: SkillId) {
  SkillId.parse(skillId);
  await lockProfile(tx, learner);
  const forgottenBefore = new Date().toISOString();
  await tx.insert(settings).values({ learnerId: learner, skillId, forgottenBefore })
    .onConflictDoUpdate({ target: [settings.learnerId, settings.skillId], set: { forgottenBefore } });
  await tx.delete(attempts).where(and(inArray(attempts.sessionId, owned(tx, learner)), eq(attempts.skillId, skillId)));
}

export async function rejectExample(tx: Transaction, learner: string, id: string, kind: "grammar" | "word") {
  const table = kind === "grammar" ? attempts : words;
  const [session] = await tx.select({ id: sessions.id }).from(sessions)
    .innerJoin(table, eq(table.sessionId, sessions.id)).where(and(eq(table.id, id), eq(sessions.learnerId, learner)))
    .for("update", { of: sessions });
  const missing = new PracticeError(404, "EXAMPLE_UNAVAILABLE", "This example is no longer available.");
  if (!session) throw missing;
  await lockProfile(tx, learner);
  const [row] = await tx.delete(table).where(and(eq(table.id, id), eq(table.sessionId, session.id))).returning();
  const [report] = await tx.select({ feedback: sessionAnalytics.feedback }).from(sessionAnalytics)
    .where(eq(sessionAnalytics.sessionId, session.id));
  if (!row || !report) throw missing;
  const feedback = Feedback.parse(report.feedback ?? {});
  feedback.rejectedMemory = [...new Set([...(feedback.rejectedMemory ?? []), fingerprint(row)])];
  await tx.update(sessionAnalytics).set({ feedback }).where(eq(sessionAnalytics.sessionId, session.id));
}

// Legacy dismissals predate stable skill IDs. Preserve the old fingerprint
// and check the matching aliases on replay, without retaining any new text.
type LegacySource = { turnIndex: number; patternId: string; evidence: string; correctionKey: string | null };
export function legacyFingerprint(row: LegacySource) {
  return createHash("sha256").update(JSON.stringify([
    row.turnIndex, row.patternId, normalize(row.evidence), row.correctionKey,
  ])).digest("hex");
}

export async function legacyRejections(tx: Transaction, rejected: Set<string>) {
  const aliases = rejected.size ? await tx.select({ patternId: patterns.id, title: patterns.title, category: categories.name })
    .from(patterns).innerJoin(categories, eq(categories.id, patterns.categoryId)) : [];
  const targets = aliases.map(item => ({ patternId: item.patternId, ids: legacyTargets(item) }));
  return (source: Source) => targets.some(({ patternId, ids }) =>
    (source.correctionKey || source.skillId && ids.includes(source.skillId)) &&
      rejected.has(legacyFingerprint({ patternId, turnIndex: source.turnIndex,
        evidence: source.quote, correctionKey: source.correctionKey ?? null })));
}
