import { boolean, doublePrecision, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { LearnerProfile } from "../../lib/schemas/profile";
import type { CheckResult, LatencyMs, SessionSpec } from "../../lib/schemas/session";

export const profiles = pgTable("profiles", {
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
  decisionReasoning: text("decision_reasoning"),
  encryptedKey: text("encrypted_key"),
  useDeploymentKey: boolean("use_deployment_key").notNull(),
  revision: uuid("revision").notNull(),
});

export const sessionAnalytics = pgTable("session_analytics", {
  sessionId: text("session_id").primaryKey().references(() => sessions.id, { onDelete: "cascade" }),
  metrics: jsonb("metrics").$type<ReturnType<typeof import("../conversation/report").reportMetrics>>().notNull(),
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
