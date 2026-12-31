CREATE TABLE "bible_research" (
	"key" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"author" text DEFAULT '' NOT NULL,
	"direct" text DEFAULT '' NOT NULL,
	"theme" text DEFAULT '' NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ticket" text NOT NULL,
	"tries" integer DEFAULT 1 NOT NULL,
	"found_at" timestamp with time zone
);
