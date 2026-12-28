CREATE TABLE "book_queue" (
	"book_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_queue_book_id_user_id_pk" PRIMARY KEY("book_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "book_share" (
	"code" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"with_audio" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "demo_account" (
	"user_id" text PRIMARY KEY NOT NULL,
	"for_user_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loan_rule" (
	"user_id" text PRIMARY KEY NOT NULL,
	"days" integer NOT NULL,
	CONSTRAINT "loan_rule_days" CHECK ("loan_rule"."days" between 1 and 365)
);
--> statement-breakpoint
ALTER TABLE "family_member" ADD COLUMN "role" text DEFAULT 'membro' NOT NULL;--> statement-breakpoint
ALTER TABLE "family_member" ADD COLUMN "shares_books" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "loan" ADD COLUMN "recalled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "loan" ADD COLUMN "recalled_by" text;--> statement-breakpoint
ALTER TABLE "book_queue" ADD CONSTRAINT "book_queue_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_queue" ADD CONSTRAINT "book_queue_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_share" ADD CONSTRAINT "book_share_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_share" ADD CONSTRAINT "book_share_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_account" ADD CONSTRAINT "demo_account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_account" ADD CONSTRAINT "demo_account_for_user_id_user_id_fk" FOREIGN KEY ("for_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_rule" ADD CONSTRAINT "loan_rule_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "book_queue_user_idx" ON "book_queue" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "book_share_once" ON "book_share" USING btree ("user_id","book_id");--> statement-breakpoint
CREATE INDEX "demo_account_for_idx" ON "demo_account" USING btree ("for_user_id");--> statement-breakpoint
ALTER TABLE "loan" ADD CONSTRAINT "loan_recalled_by_user_id_fk" FOREIGN KEY ("recalled_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "family_one_owner_idx" ON "family_member" USING btree ("family_id") WHERE "family_member"."role" = 'dono';--> statement-breakpoint
UPDATE "family_member" SET "role" = 'dono' WHERE ("family_id", "user_id") IN (
	SELECT DISTINCT ON ("family_id") "family_id", "user_id"
	FROM "family_member"
	ORDER BY "family_id", "joined_at", "user_id"
);
