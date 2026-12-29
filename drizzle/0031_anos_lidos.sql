CREATE TABLE "read_year" (
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"was_read" boolean NOT NULL,
	CONSTRAINT "read_year_user_id_book_id_year_pk" PRIMARY KEY("user_id","book_id","year")
);
--> statement-breakpoint
ALTER TABLE "read_year" ADD CONSTRAINT "read_year_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "read_year" ADD CONSTRAINT "read_year_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "read_year_book_idx" ON "read_year" USING btree ("book_id");