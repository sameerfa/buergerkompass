CREATE TABLE "ops"."imprint" (
	"id" text PRIMARY KEY DEFAULT 'current' NOT NULL,
	"providers" jsonb NOT NULL,
	"editors" jsonb NOT NULL,
	"phone" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
