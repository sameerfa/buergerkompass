ALTER TABLE "representation"."mandates" ADD COLUMN "source" text DEFAULT 'wikipedia' NOT NULL;--> statement-breakpoint
ALTER TABLE "representation"."mandates" ADD COLUMN "note" text;