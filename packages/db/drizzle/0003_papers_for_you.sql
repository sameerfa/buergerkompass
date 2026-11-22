ALTER TABLE "decisions"."papers" ADD COLUMN "for_you" jsonb;--> statement-breakpoint
ALTER TABLE "decisions"."papers" ADD COLUMN "draft_version" smallint DEFAULT 0 NOT NULL;