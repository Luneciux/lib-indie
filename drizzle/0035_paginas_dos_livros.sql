CREATE TABLE "book_pages" (
	"key" text PRIMARY KEY NOT NULL,
	"pages" integer,
	"exact" boolean DEFAULT false NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL
);
