CREATE TABLE "page_timing" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"book_id" uuid,
	"seconds" integer NOT NULL,
	"pages" integer NOT NULL,
	"book_pages" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "page_timing_amounts" CHECK ("page_timing"."seconds" > 0 and "page_timing"."pages" > 0)
);
--> statement-breakpoint
ALTER TABLE "page_timing" ADD CONSTRAINT "page_timing_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_timing" ADD CONSTRAINT "page_timing_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "page_timing_user_idx" ON "page_timing" USING btree ("user_id","book_id");