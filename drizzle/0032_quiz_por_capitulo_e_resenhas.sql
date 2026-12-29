ALTER TABLE "book_quiz" ADD COLUMN "created_by" text;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "book_quiz" ADD CONSTRAINT "book_quiz_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
UPDATE "review" SET "created_at" = "updated_at";
