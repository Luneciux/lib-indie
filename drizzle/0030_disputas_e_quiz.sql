CREATE TABLE "book_quiz" (
	"key" text PRIMARY KEY NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quiz_result" (
	"key" text NOT NULL,
	"user_id" text NOT NULL,
	"answers" integer[] NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "quiz_result_key_user_id_pk" PRIMARY KEY("key","user_id")
);
--> statement-breakpoint
ALTER TABLE "challenge" ADD COLUMN "rules" jsonb;--> statement-breakpoint
ALTER TABLE "quiz_result" ADD CONSTRAINT "quiz_result_key_book_quiz_key_fk" FOREIGN KEY ("key") REFERENCES "public"."book_quiz"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_result" ADD CONSTRAINT "quiz_result_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quiz_result_user_idx" ON "quiz_result" USING btree ("user_id");