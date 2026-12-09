CREATE TYPE "public"."turn_speaker" AS ENUM('learner', 'partner');--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"profile" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"learner_id" text NOT NULL,
	"spec" jsonb NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"transcript_deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "turns" (
	"session_id" text NOT NULL,
	"idx" integer NOT NULL,
	"speaker" "turn_speaker" NOT NULL,
	"text" text,
	"raw_transcript" text,
	"check" jsonb,
	"latency_ms" jsonb,
	CONSTRAINT "turns_session_id_idx_pk" PRIMARY KEY("session_id","idx")
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_learner_id_profiles_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turns" ADD CONSTRAINT "turns_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sessions_learner_started_idx" ON "sessions" USING btree ("learner_id","started_at");