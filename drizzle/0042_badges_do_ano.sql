CREATE TABLE "year_mark" (
	"user_id" text NOT NULL,
	"year" integer NOT NULL,
	"badge" text NOT NULL,
	"day" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "year_mark_user_id_year_badge_pk" PRIMARY KEY("user_id","year","badge")
);
--> statement-breakpoint
ALTER TABLE "year_mark" ADD CONSTRAINT "year_mark_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;