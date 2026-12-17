CREATE TABLE "participation"."quiz_stats" (
	"question" text PRIMARY KEY NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"right" integer DEFAULT 0 NOT NULL
);
