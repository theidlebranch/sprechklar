ALTER TABLE "session_analytics" ADD COLUMN "revision" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "session_analytics" ADD COLUMN "feedback" jsonb;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "disputed" boolean DEFAULT false NOT NULL;