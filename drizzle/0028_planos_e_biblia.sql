CREATE TABLE "bible_read" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"book" text NOT NULL,
	"chapter" integer NOT NULL,
	"day" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bible_read_once" UNIQUE NULLS NOT DISTINCT("user_id","book","chapter","day")
);
--> statement-breakpoint
CREATE TABLE "roadmap" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"starts_on" date NOT NULL,
	"weekdays" integer[] NOT NULL,
	"pace" integer,
	"auto_order" boolean DEFAULT true NOT NULL,
	"bible" text[] DEFAULT '{}'::text[] NOT NULL,
	"bible_ends_on" date,
	"bible_mixed" boolean DEFAULT false NOT NULL,
	"bible_again" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roadmap_book" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roadmap_id" uuid NOT NULL,
	"book_id" uuid,
	"title" text NOT NULL,
	"author" text DEFAULT '' NOT NULL,
	"cover_url" text,
	"position" integer NOT NULL,
	"pages" integer,
	"pages_from" text,
	"pages_checked_at" timestamp with time zone,
	"page" integer DEFAULT 0 NOT NULL,
	"page_on" date,
	"page_from" integer DEFAULT 0 NOT NULL,
	"done_on" date
);
--> statement-breakpoint
ALTER TABLE "bible_read" ADD CONSTRAINT "bible_read_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap" ADD CONSTRAINT "roadmap_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_book" ADD CONSTRAINT "roadmap_book_roadmap_id_roadmap_id_fk" FOREIGN KEY ("roadmap_id") REFERENCES "public"."roadmap"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_book" ADD CONSTRAINT "roadmap_book_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "roadmap_user_idx" ON "roadmap" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "roadmap_book_roadmap_idx" ON "roadmap_book" USING btree ("roadmap_id");