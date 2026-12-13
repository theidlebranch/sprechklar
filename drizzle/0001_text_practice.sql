ALTER TABLE "turns" ADD COLUMN "request_id" uuid;--> statement-breakpoint
ALTER TABLE "turns" ADD COLUMN "processing_until" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "turns_session_request_idx" ON "turns" USING btree ("session_id","request_id");