CREATE TABLE "cover_photo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cover_photo_book_id_unique" UNIQUE("book_id")
);
--> statement-breakpoint
ALTER TABLE "cover_photo" ADD CONSTRAINT "cover_photo_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;