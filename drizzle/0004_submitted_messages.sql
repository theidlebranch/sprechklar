-- Old rows used text only when edited. Preserve the exact submission in either case.
LOCK TABLE "turns" IN ACCESS EXCLUSIVE MODE;--> statement-breakpoint
UPDATE "turns" SET "text" = "raw_transcript"
WHERE "speaker" = 'learner' AND "text" IS NULL AND "raw_transcript" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "turns" DROP COLUMN "raw_transcript";
