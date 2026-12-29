CREATE TABLE "learner_skill_settings" (
	"learner_id" text NOT NULL,
	"skill_id" text NOT NULL,
	"forgotten_before" timestamp with time zone NOT NULL,
	CONSTRAINT "learner_skill_settings_learner_id_skill_id_pk" PRIMARY KEY("learner_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE "memory_observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" text NOT NULL,
	"turn_index" integer NOT NULL,
	"quote" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"skill_id" text NOT NULL,
	"outcome" text NOT NULL,
	"normalized" text NOT NULL,
	"correction" text,
	"correction_key" text,
	CONSTRAINT "memory_outcome" CHECK (("memory_observations"."outcome" = 'mistake' AND "memory_observations"."correction" IS NOT NULL AND "memory_observations"."correction_key" IS NOT NULL)
    OR ("memory_observations"."outcome" IN ('correct', 'prompted') AND "memory_observations"."correction" IS NULL AND "memory_observations"."correction_key" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "memory_publications" (
	"session_id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"revision" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "memory_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" text NOT NULL,
	"turn_index" integer NOT NULL,
	"quote" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"correction" text NOT NULL,
	"correction_key" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "learner_skill_settings" ADD CONSTRAINT "learner_skill_settings_learner_id_profiles_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_observations" ADD CONSTRAINT "memory_observations_session_id_memory_publications_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."memory_publications"("session_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_observations" ADD CONSTRAINT "memory_observations_session_id_turn_index_turns_session_id_idx_fk" FOREIGN KEY ("session_id","turn_index") REFERENCES "public"."turns"("session_id","idx") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_publications" ADD CONSTRAINT "memory_publications_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_words" ADD CONSTRAINT "memory_words_session_id_memory_publications_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."memory_publications"("session_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_words" ADD CONSTRAINT "memory_words_session_id_turn_index_turns_session_id_idx_fk" FOREIGN KEY ("session_id","turn_index") REFERENCES "public"."turns"("session_id","idx") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "memory_attempt" ON "memory_observations" USING btree ("session_id","turn_index","skill_id","normalized");--> statement-breakpoint
CREATE UNIQUE INDEX "memory_fix" ON "memory_observations" USING btree ("session_id","turn_index","correction_key");--> statement-breakpoint
CREATE UNIQUE INDEX "memory_word_fix" ON "memory_words" USING btree ("session_id","turn_index","correction_key");