ALTER TABLE "participation"."hearings" ADD COLUMN "kind" text DEFAULT 'auslegung' NOT NULL;--> statement-breakpoint
ALTER TABLE "participation"."hearings" ADD COLUMN "place" text;--> statement-breakpoint
ALTER TABLE "participation"."hearings" ADD COLUMN "plan_key" text;--> statement-breakpoint
ALTER TABLE "participation"."hearings" ADD COLUMN "objection_until" timestamp with time zone;--> statement-breakpoint
UPDATE "participation"."hearings" SET "kind" = 'planfeststellung' WHERE "source" = 'uvp';