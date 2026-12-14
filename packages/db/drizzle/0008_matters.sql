CREATE TABLE "decisions"."draft_evals" (
	"version" smallint PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"results" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "decisions"."matters" (
	"id" text PRIMARY KEY NOT NULL,
	"members" text[] NOT NULL,
	"title" jsonb,
	"badge" jsonb,
	"about" jsonb,
	"for_you" jsonb,
	"next" jsonb,
	"dropped" jsonb,
	"draft_version" smallint DEFAULT 0 NOT NULL,
	"reviewed" boolean DEFAULT false NOT NULL,
	"drafted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "decisions"."papers" ADD COLUMN "body" text;--> statement-breakpoint
ALTER TABLE "decisions"."papers" ADD COLUMN "plain" text;--> statement-breakpoint
ALTER TABLE "decisions"."papers" ADD COLUMN "sessions" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "decisions"."papers" ADD COLUMN "body_at" timestamp with time zone;