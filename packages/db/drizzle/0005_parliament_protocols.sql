CREATE SCHEMA "parliament";
--> statement-breakpoint
CREATE TABLE "parliament"."protocols" (
	"id" text PRIMARY KEY NOT NULL,
	"term" smallint NOT NULL,
	"session" integer NOT NULL,
	"sitting_on" date,
	"sha256" text NOT NULL,
	"pdf" "bytea" NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"parsed_at" timestamp with time zone,
	"parser_version" smallint DEFAULT 0 NOT NULL,
	"items" integer,
	"understood" integer
);
--> statement-breakpoint
CREATE TABLE "parliament"."results" (
	"id" text PRIMARY KEY NOT NULL,
	"protocol_id" text NOT NULL,
	"seq" integer NOT NULL,
	"top" text,
	"drucksache" text,
	"title" text,
	"submitter" text,
	"report" text,
	"part" text,
	"note" text,
	"section" text,
	"raw" text NOT NULL,
	"kind" text,
	"unanimous" boolean DEFAULT false NOT NULL,
	"yes" text[] DEFAULT '{}' NOT NULL,
	"no" text[] DEFAULT '{}' NOT NULL,
	"abstain" text[] DEFAULT '{}' NOT NULL,
	"committee" text,
	"roll_call" boolean DEFAULT false NOT NULL,
	"amended" boolean DEFAULT false NOT NULL,
	"understood" boolean NOT NULL,
	"page" smallint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "results_drucksache_idx" ON "parliament"."results" USING btree ("drucksache");--> statement-breakpoint
CREATE INDEX "results_protocol_idx" ON "parliament"."results" USING btree ("protocol_id");