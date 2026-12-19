CREATE TABLE "learning_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" text NOT NULL,
	"turn_index" integer NOT NULL,
	"pattern_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"evidence" text NOT NULL,
	"correction_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learner_pattern_settings" (
	"learner_id" text NOT NULL,
	"pattern_id" uuid NOT NULL,
	"forgotten_before" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_pattern_settings_learner_id_pattern_id_pk" PRIMARY KEY("learner_id","pattern_id")
);
--> statement-breakpoint
CREATE TABLE "learning_patterns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "memory_reset_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "learning_observations" ADD CONSTRAINT "learning_observations_pattern_id_learning_patterns_id_fk" FOREIGN KEY ("pattern_id") REFERENCES "public"."learning_patterns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_observations" ADD CONSTRAINT "learning_observations_session_id_turn_index_turns_session_id_idx_fk" FOREIGN KEY ("session_id","turn_index") REFERENCES "public"."turns"("session_id","idx") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_pattern_settings" ADD CONSTRAINT "learner_pattern_settings_learner_id_profiles_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_pattern_settings" ADD CONSTRAINT "learner_pattern_settings_pattern_id_learning_patterns_id_fk" FOREIGN KEY ("pattern_id") REFERENCES "public"."learning_patterns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_patterns" ADD CONSTRAINT "learning_patterns_category_id_learning_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."learning_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "category_name" ON "learning_categories" USING btree (lower(trim("name")));--> statement-breakpoint
CREATE UNIQUE INDEX "observation_source" ON "learning_observations" USING btree ("session_id","turn_index","pattern_id","evidence",coalesce("correction_key", ''));--> statement-breakpoint
CREATE INDEX "observation_pattern" ON "learning_observations" USING btree ("pattern_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pattern_title" ON "learning_patterns" USING btree (lower(trim("title")));