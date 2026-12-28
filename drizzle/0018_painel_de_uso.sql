CREATE TABLE "ai_quota" (
	"kind" text PRIMARY KEY NOT NULL,
	"remaining" integer NOT NULL,
	"limit" integer NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visit" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visit_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "visit_day_idx" ON "visit" USING btree ("day");