CREATE TABLE "bible_stop" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"book" text NOT NULL,
	"chapter" integer NOT NULL,
	"verse" integer NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "bible_stop_once" UNIQUE("user_id","book","chapter","day")
);
--> statement-breakpoint
ALTER TABLE "roadmap" ADD COLUMN "bible_ready" text;--> statement-breakpoint
ALTER TABLE "bible_stop" ADD CONSTRAINT "bible_stop_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;