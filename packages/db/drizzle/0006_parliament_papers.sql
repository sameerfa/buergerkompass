CREATE TABLE "parliament"."papers" (
	"id" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"tried_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" text,
	"date" date,
	"factions" text[] DEFAULT '{}' NOT NULL,
	"petitum" text,
	"points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reasons" text,
	"short" jsonb,
	"about" jsonb,
	"for_you" jsonb,
	"next" jsonb,
	"parts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"places" text[] DEFAULT '{}' NOT NULL,
	"draft_version" smallint DEFAULT 0 NOT NULL,
	"reviewed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "parliament"."results" ADD COLUMN "answers" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
CREATE INDEX "results_answers_idx" ON "parliament"."results" USING gin ("answers");