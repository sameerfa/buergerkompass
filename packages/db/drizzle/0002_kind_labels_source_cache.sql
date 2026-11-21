CREATE TABLE "decisions"."kind_labels" (
	"kind" text PRIMARY KEY NOT NULL,
	"label" jsonb NOT NULL,
	"explain" jsonb NOT NULL,
	"reviewed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ops"."source_cache" (
	"url" text PRIMARY KEY NOT NULL,
	"title" text,
	"text" text,
	"summary" jsonb,
	"status" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
