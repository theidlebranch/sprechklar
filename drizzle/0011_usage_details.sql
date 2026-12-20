ALTER TABLE "model_usage" ADD COLUMN "session_id" text;--> statement-breakpoint
ALTER TABLE "model_usage" ADD COLUMN "request_id" uuid;--> statement-breakpoint
ALTER TABLE "model_usage" ADD COLUMN "attempt" integer;--> statement-breakpoint
ALTER TABLE "model_usage" ADD COLUMN "duration_ms" integer;--> statement-breakpoint
ALTER TABLE "model_usage" ADD COLUMN "cost_usd" numeric;--> statement-breakpoint
ALTER TABLE "model_usage" ADD COLUMN "reasoning_tokens" integer;--> statement-breakpoint
ALTER TABLE "model_usage" ADD COLUMN "served_model" text;--> statement-breakpoint
ALTER TABLE "model_usage" ADD CONSTRAINT "model_usage_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "model_usage_attempt_idx" ON "model_usage" USING btree ("learner_id","request_id","operation","attempt");