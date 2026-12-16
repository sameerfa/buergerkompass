CREATE TABLE "parliament"."draft_evals" (
	"version" smallint PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"results" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
