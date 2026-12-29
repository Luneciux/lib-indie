CREATE TABLE "challenge" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"metric" text DEFAULT 'pontos' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"owner_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "challenge_dates" CHECK ("challenge"."ends_on" >= "challenge"."starts_on")
);
--> statement-breakpoint
CREATE TABLE "challenge_member" (
	"challenge_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"joined_at" timestamp with time zone,
	CONSTRAINT "challenge_member_challenge_id_user_id_pk" PRIMARY KEY("challenge_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "checkin" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"book_id" uuid,
	"day" date NOT NULL,
	"minutes" integer DEFAULT 0 NOT NULL,
	"pages" integer DEFAULT 0 NOT NULL,
	"chapters" integer DEFAULT 0 NOT NULL,
	"blocks" integer DEFAULT 0 NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"goal_met" boolean DEFAULT false NOT NULL,
	"won" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "checkin_amounts" CHECK ("checkin"."minutes" >= 0 and "checkin"."pages" >= 0 and "checkin"."chapters" >= 0 and "checkin"."blocks" >= 0)
);
--> statement-breakpoint
CREATE TABLE "reading_goal" (
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"unit" text NOT NULL,
	"per_day" integer NOT NULL,
	"chapters" integer DEFAULT 0 NOT NULL,
	"names" text[] DEFAULT '{}'::text[] NOT NULL,
	"before" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reading_goal_user_id_book_id_pk" PRIMARY KEY("user_id","book_id"),
	CONSTRAINT "reading_goal_amounts" CHECK ("reading_goal"."per_day" > 0 and "reading_goal"."chapters" >= 0)
);
--> statement-breakpoint
ALTER TABLE "challenge" ADD CONSTRAINT "challenge_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_member" ADD CONSTRAINT "challenge_member_challenge_id_challenge_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenge"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_member" ADD CONSTRAINT "challenge_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin" ADD CONSTRAINT "checkin_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin" ADD CONSTRAINT "checkin_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_goal" ADD CONSTRAINT "reading_goal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_goal" ADD CONSTRAINT "reading_goal_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "challenge_member_user_idx" ON "challenge_member" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "checkin_user_day_idx" ON "checkin" USING btree ("user_id","day");