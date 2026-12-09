import { index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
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
  endedAt: timestamp("ended_at", { withTimezone: true, mode: "string" }),
  transcriptDeletedAt: timestamp("transcript_deleted_at", { withTimezone: true, mode: "string" }),
}, (table) => [index("sessions_learner_started_idx").on(table.learnerId, table.startedAt)]);

export const turnSpeaker = pgEnum("turn_speaker", ["learner", "partner"]);

export const turns = pgTable("turns", {
  sessionId: text("session_id").notNull().references(() => sessions.id, { onDelete: "cascade" }),
  index: integer("idx").notNull(),
  speaker: turnSpeaker("speaker").notNull(),
  text: text("text"),
  rawTranscript: text("raw_transcript"),
  check: jsonb("check").$type<ReturnType<typeof CheckResult.parse>>(),
  latencyMs: jsonb("latency_ms").$type<ReturnType<typeof LatencyMs.parse>>(),
}, (table) => [primaryKey({ columns: [table.sessionId, table.index] })]);
