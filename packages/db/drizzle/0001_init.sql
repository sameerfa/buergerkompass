CREATE SCHEMA "area";
--> statement-breakpoint
CREATE SCHEMA "decisions";
--> statement-breakpoint
CREATE SCHEMA "funding";
--> statement-breakpoint
CREATE SCHEMA "participation";
--> statement-breakpoint
CREATE SCHEMA "projects";
--> statement-breakpoint
CREATE SCHEMA "representation";
--> statement-breakpoint
CREATE SCHEMA "ops";
--> statement-breakpoint
CREATE TABLE "area"."addresses" (
	"id" text PRIMARY KEY NOT NULL,
	"street" text NOT NULL,
	"number" text NOT NULL,
	"postcode" text,
	"stadtteil" text,
	"ortsteil" text,
	"bezirk" text NOT NULL,
	"wk_bu" text,
	"wk_bt" text,
	"wk_bv" text,
	"pk" text,
	"school" text,
	"finanzamt" text,
	"amtsgericht" text,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"geom" geometry(Geometry, 4326) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "area"."bezirke" (
	"name" text PRIMARY KEY NOT NULL,
	"geom" geometry(Geometry, 4326) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "area"."streets" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"label" text
);
--> statement-breakpoint
CREATE TABLE "decisions"."papers" (
	"id" text PRIMARY KEY NOT NULL,
	"number" text,
	"title" text NOT NULL,
	"kind" text,
	"bezirk" text,
	"excerpt" text,
	"published_at" timestamp with time zone,
	"stadtteile" text[] DEFAULT '{}' NOT NULL,
	"streets" text[] DEFAULT '{}' NOT NULL,
	"text_hash" text,
	"short" jsonb,
	"about" jsonb,
	"reviewed" boolean DEFAULT false NOT NULL,
	"first_seen" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "funding"."grants" (
	"inez" text PRIMARY KEY NOT NULL,
	"decided_on" date,
	"year" integer,
	"decision_kind" text,
	"recipient" text,
	"recipient_public" boolean DEFAULT true NOT NULL,
	"authority" text,
	"office" text,
	"purpose" text,
	"period_from" date,
	"period_to" date,
	"kind" text,
	"amount" numeric(14, 2)
);
--> statement-breakpoint
CREATE TABLE "participation"."surveys" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"districts" text,
	"themes" text,
	"status" text NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"responsible" text,
	"link" text,
	"contributions" integer,
	"comments" integer,
	"documentation" jsonb,
	"lat" double precision,
	"lon" double precision,
	"geom" geometry(Geometry, 4326),
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects"."items" (
	"id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"stage" text NOT NULL,
	"title" text NOT NULL,
	"org" text,
	"starts_on" date,
	"ends_on" date,
	"link" text,
	"bezirk" text,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"geom" geometry(Geometry, 4326) NOT NULL,
	"props" jsonb NOT NULL,
	"text_hash" text,
	"short" jsonb,
	"about" jsonb,
	"for_you" jsonb,
	"reviewed" boolean DEFAULT false NOT NULL,
	"first_seen" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL,
	"gone_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "representation"."mandates" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"party" text,
	"constituency_no" text,
	"constituency_label" text,
	"list_position" integer,
	"mandate_won" text,
	"profile_url" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ops"."source_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"last_run_at" timestamp with time zone,
	"last_ok_at" timestamp with time zone,
	"last_error" text,
	"items" integer,
	"etag" text
);
--> statement-breakpoint
CREATE INDEX "addresses_street_number_idx" ON "area"."addresses" USING btree (lower("street"),lower("number"));--> statement-breakpoint
CREATE INDEX "addresses_geom_idx" ON "area"."addresses" USING gist ("geom");--> statement-breakpoint
CREATE INDEX "bezirke_geom_idx" ON "area"."bezirke" USING gist ("geom");--> statement-breakpoint
CREATE INDEX "streets_name_idx" ON "area"."streets" USING btree (lower("name") text_pattern_ops);--> statement-breakpoint
CREATE INDEX "papers_bezirk_idx" ON "decisions"."papers" USING btree ("bezirk");--> statement-breakpoint
CREATE INDEX "papers_published_idx" ON "decisions"."papers" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "papers_stadtteile_idx" ON "decisions"."papers" USING gin ("stadtteile");--> statement-breakpoint
CREATE INDEX "papers_streets_idx" ON "decisions"."papers" USING gin ("streets");--> statement-breakpoint
CREATE INDEX "grants_authority_idx" ON "funding"."grants" USING btree ("authority");--> statement-breakpoint
CREATE INDEX "grants_year_idx" ON "funding"."grants" USING btree ("year");--> statement-breakpoint
CREATE INDEX "surveys_geom_idx" ON "participation"."surveys" USING gist ("geom");--> statement-breakpoint
CREATE INDEX "items_geom_idx" ON "projects"."items" USING gist ("geom");--> statement-breakpoint
CREATE INDEX "items_bezirk_idx" ON "projects"."items" USING btree ("bezirk");