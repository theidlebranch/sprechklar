CREATE TABLE "session_analytics" (
	"session_id" text PRIMARY KEY NOT NULL,
	"metrics" jsonb NOT NULL,
	"analysis" jsonb,
	"status" text NOT NULL,
	"lease" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "session_analytics" ADD CONSTRAINT "session_analytics_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;