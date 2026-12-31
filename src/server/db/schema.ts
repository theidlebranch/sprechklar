import { sql } from "drizzle-orm";
import { check, foreignKey, boolean, doublePrecision, index, integer, numeric, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { LearnerProfile } from "../../lib/schemas/profile";
import type { CheckResult, LatencyMs, SessionSpec } from "../../lib/schemas/session";

export const profiles = pgTable("profiles", {
  memoryResetAt: timestamp("memory_reset_at", { withTimezone: true, mode: "string" }),
  id: text("id").primaryKey(),
  profile: jsonb("profile").$type<LearnerProfile>().notNull(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  learnerId: text("learner_id").notNull().references(() => profiles.id),
  spec: jsonb("spec").$type<SessionSpec>().notNull(),
  startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }).notNull(),
  activeMs: integer("active_ms"),
  freeChatMs: integer("free_chat_ms"),
  endedAt: timestamp("ended_at", { withTimezone: true, mode: "string" }),
  transcriptDeletedAt: timestamp("transcript_deleted_at", { withTimezone: true, mode: "string" }),
}, (table) => [index("sessions_learner_started_idx").on(table.learnerId, table.startedAt)]);

export const turnSpeaker = pgEnum("turn_speaker", ["learner", "partner"]);

export const turns = pgTable("turns", {
  sessionId: text("session_id").notNull().references(() => sessions.id, { onDelete: "cascade" }),
  index: integer("idx").notNull(),
  speaker: turnSpeaker("speaker").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  inputMode: text("input_mode"),
  rawSttText: text("raw_stt_text"),
  sentText: text("sent_text"),
  editDistance: integer("edit_distance"),
  sttConfidence: doublePrecision("stt_confidence"),
  speechStartedAt: timestamp("speech_started_at", { withTimezone: true, mode: "string" }),
  speechEndedAt: timestamp("speech_ended_at", { withTimezone: true, mode: "string" }),
  speakingMs: integer("speaking_ms"),
  partnerTtsEndedAt: timestamp("partner_tts_ended_at", { withTimezone: true, mode: "string" }),
  responseLatencyMs: integer("response_latency_ms"),
  hintTierUsed: integer("hint_tier_used"),
  usedEnglishFallback: boolean("used_english_fallback"),
  activeMs: integer("active_ms"),
  disputed: boolean("disputed").notNull().default(false),
  text: text("text"),
  requestId: uuid("request_id"),
  processingUntil: timestamp("processing_until", { withTimezone: true, mode: "date" }),
  check: jsonb("check").$type<ReturnType<typeof CheckResult.parse>>(),
  latencyMs: jsonb("latency_ms").$type<ReturnType<typeof LatencyMs.parse>>(),
}, (table) => [
  primaryKey({ columns: [table.sessionId, table.index] }),
  uniqueIndex("turns_session_request_idx").on(table.sessionId, table.requestId),
]);

export const modelSettings = pgTable("model_settings", {
  deploymentId: text("deployment_id").primaryKey(),
  provider: text("provider").notNull(),
  baseUrl: text("base_url").notNull(),
  model: text("model").notNull(),
  reasoning: text("reasoning"),
  decisionModel: text("decision_model"),
  reportModel: text("report_model"),
  decisionReasoning: text("decision_reasoning"),
  encryptedKey: text("encrypted_key"),
  useDeploymentKey: boolean("use_deployment_key").notNull(),
  revision: uuid("revision").notNull(),
});

export const sessionAnalytics = pgTable("session_analytics", {
  sessionId: text("session_id").primaryKey().references(() => sessions.id, { onDelete: "cascade" }),
  metrics: jsonb("metrics").$type<ReturnType<typeof import("../conversation/report").reportMetrics> & { goalCount?: number; goodbyeReached?: boolean }>().notNull(),
  revision: integer("revision").notNull().default(0),
  feedback: jsonb("feedback").$type<import("../../lib/schemas/feedback").Feedback>(),
  analysis: jsonb("analysis").$type<NonNullable<ReturnType<typeof import("../conversation/report").parseAnalysis>>>(),
  status: text("status", { enum: ["queued", "running", "ready", "failed", "empty"] }).notNull(),
  lease: timestamp("lease", { withTimezone: true, mode: "date" }),
});

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  joinedAt: timestamp("joined_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
});

const created = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updated = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date());

export const categories = pgTable("learning_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  createdAt: created(), updatedAt: updated(),
}, t => [uniqueIndex("category_name").on(sql`lower(trim(${t.name}))`)]);

export const patterns = pgTable("learning_patterns", {
  id: uuid("id").defaultRandom().primaryKey(),
  categoryId: uuid("category_id").notNull().references(() => categories.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  createdAt: created(), updatedAt: updated(),
}, t => [uniqueIndex("pattern_title").on(sql`lower(trim(${t.title}))`)]);

export const observations = pgTable("learning_observations", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: text("session_id").notNull(),
  turnIndex: integer("turn_index").notNull(),
  patternId: uuid("pattern_id").notNull().references(() => patterns.id),
  outcome: text("outcome").$type<"mistake" | "independent" | "prompted">().notNull(),
  evidence: text("evidence").notNull(),
  correctionKey: text("correction_key"),
  createdAt: created(),
}, t => [
  foreignKey({ columns: [t.sessionId, t.turnIndex], foreignColumns: [turns.sessionId, turns.index] }).onDelete("cascade"),
  uniqueIndex("observation_source").on(t.sessionId, t.turnIndex, t.patternId, t.evidence, sql`coalesce(${t.correctionKey}, '')`),
  index("observation_pattern").on(t.patternId),
]);

export const patternSettings = pgTable("learner_pattern_settings", {
  learnerId: text("learner_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  patternId: uuid("pattern_id").notNull().references(() => patterns.id),
  forgottenBefore: timestamp("forgotten_before", { withTimezone: true, mode: "string" }).notNull(),
  createdAt: created(), updatedAt: updated(),
}, t => [primaryKey({ columns: [t.learnerId, t.patternId] })]);

// Settings tests can precede the learner's first practice profile.
export const modelUsage = pgTable("model_usage", {
  id: uuid("id").defaultRandom().primaryKey(),
  learnerId: text("learner_id").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
  operation: text("operation").notNull(),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  input: integer("input_tokens"),
  output: integer("output_tokens"),
  cached: integer("cached_tokens"),
  sessionId: text("session_id").references(() => sessions.id, { onDelete: "set null" }),
  requestId: uuid("request_id"),
  attempt: integer("attempt"),
  durationMs: integer("duration_ms"),
  costUsd: numeric("cost_usd"),
  reasoningTokens: integer("reasoning_tokens"),
  servedModel: text("served_model"),
}, table => [
  index("model_usage_learner_time_idx").on(table.learnerId, table.recordedAt),
  uniqueIndex("model_usage_attempt_idx").on(table.learnerId, table.requestId, table.operation, table.attempt),
]);

// A publication marker distinguishes a successfully processed empty session
// from a session awaiting import. No transcript or computed scores live here.
export const memoryPublications = pgTable("memory_publications", {
  sessionId: text("session_id").primaryKey().references(() => sessions.id, { onDelete: "cascade" }),
  source: text("source", { enum: ["legacy", "report"] }).notNull(),
  revision: integer("revision").notNull(),
});

type MemorySkillId = import("../../lib/memory-v1/skills").SkillId;
const memorySource = () => ({
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: text("session_id").notNull().references(() => memoryPublications.sessionId, { onDelete: "cascade" }),
  turnIndex: integer("turn_index").notNull(),
  quote: text("quote").notNull(),
  createdAt: created(),
});

export const memoryObservations = pgTable("memory_observations", {
  ...memorySource(),
  skillId: text("skill_id").$type<MemorySkillId>().notNull(),
  outcome: text("outcome", { enum: ["correct", "prompted", "mistake"] }).notNull(),
  normalized: text("normalized").notNull(),
  correction: text("correction"),
  correctionKey: text("correction_key"),
}, t => [
  foreignKey({ columns: [t.sessionId, t.turnIndex], foreignColumns: [turns.sessionId, turns.index] }).onDelete("cascade"),
  uniqueIndex("memory_attempt").on(t.sessionId, t.turnIndex, t.skillId, t.normalized),
  uniqueIndex("memory_fix").on(t.sessionId, t.turnIndex, t.correctionKey),
  check("memory_outcome", sql`(${t.outcome} = 'mistake' AND ${t.correction} IS NOT NULL AND ${t.correctionKey} IS NOT NULL)
    OR (${t.outcome} IN ('correct', 'prompted') AND ${t.correction} IS NULL AND ${t.correctionKey} IS NULL)`),
]);

// Provisional vocabulary is never part of a grammar score.
export const memoryWords = pgTable("memory_words", {
  ...memorySource(),
  correction: text("correction").notNull(),
  correctionKey: text("correction_key").notNull(),
}, t => [
  foreignKey({ columns: [t.sessionId, t.turnIndex], foreignColumns: [turns.sessionId, turns.index] }).onDelete("cascade"),
  uniqueIndex("memory_word_fix").on(t.sessionId, t.turnIndex, t.correctionKey),
]);

export const learnerSkillSettings = pgTable("learner_skill_settings", {
  learnerId: text("learner_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  skillId: text("skill_id").$type<MemorySkillId>().notNull(),
  forgottenBefore: timestamp("forgotten_before", { withTimezone: true, mode: "string" }).notNull(),
}, t => [primaryKey({ columns: [t.learnerId, t.skillId] })]);
