CREATE TABLE "book_change" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"by_ids" text[] NOT NULL,
	"before" jsonb NOT NULL,
	"after" jsonb NOT NULL,
	"before_photo" "bytea",
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "book_change" ADD CONSTRAINT "book_change_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;