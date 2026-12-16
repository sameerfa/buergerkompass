CREATE TABLE "participation"."hearings" (
	"id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"title" text NOT NULL,
	"about" text,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"responsible" text,
	"link" text NOT NULL,
	"notice" text,
	"hearing_at" timestamp with time zone,
	"bezirk" text,
	"lat" double precision,
	"lon" double precision,
	"geom" geometry(Geometry, 4326),
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "hearings_geom_idx" ON "participation"."hearings" USING gist ("geom");--> statement-breakpoint
CREATE INDEX "hearings_ends_idx" ON "participation"."hearings" USING btree ("ends_at");