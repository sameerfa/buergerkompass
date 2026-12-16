CREATE TABLE "decisions"."meetings" (
	"id" text PRIMARY KEY NOT NULL,
	"bezirk" text NOT NULL,
	"date" text NOT NULL,
	"time" text,
	"title" text NOT NULL,
	"place" text,
	"agenda" text[] DEFAULT '{}' NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "meetings_bezirk_date_idx" ON "decisions"."meetings" USING btree ("bezirk","date");--> statement-breakpoint
CREATE INDEX "meetings_agenda_idx" ON "decisions"."meetings" USING gin ("agenda");