ALTER TABLE "sessions" ADD COLUMN "active_ms" integer;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "free_chat_ms" integer;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "created_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "input_mode" text;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "raw_stt_text" text;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "sent_text" text;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "edit_distance" integer;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "stt_confidence" double precision;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "speech_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "speech_ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "speaking_ms" integer;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "partner_tts_ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "response_latency_ms" integer;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "hint_tier_used" integer;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "used_english_fallback" boolean;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "active_ms" integer;