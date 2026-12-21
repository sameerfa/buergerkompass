ALTER TABLE "decisions"."papers" ADD COLUMN "outcomes" jsonb;--> statement-breakpoint
ALTER TABLE "decisions"."papers" ADD COLUMN "outcome_at" timestamp with time zone;