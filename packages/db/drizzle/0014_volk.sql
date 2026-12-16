CREATE TABLE "participation"."volk" (
	"no" integer PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"stage" text NOT NULL,
	"initiative_from" text,
	"initiative_to" text,
	"begehren_from" text,
	"begehren_to" text,
	"entscheid_on" text,
	"remark" text,
	"stand" text NOT NULL,
	"source" text NOT NULL,
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL
);
