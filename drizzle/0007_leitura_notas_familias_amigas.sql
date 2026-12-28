CREATE TABLE "family_link" (
	"family_a" uuid NOT NULL,
	"family_b" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "family_link_family_a_family_b_pk" PRIMARY KEY("family_a","family_b"),
	CONSTRAINT "family_link_order" CHECK ("family_link"."family_a" < "family_link"."family_b")
);
--> statement-breakpoint
CREATE TABLE "family_link_request" (
	"family_id" uuid NOT NULL,
	"from_user_id" text NOT NULL,
	"to_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "family_link_request_family_id_to_user_id_pk" PRIMARY KEY("family_id","to_user_id")
);
--> statement-breakpoint
CREATE TABLE "reading" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "review" (
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"answers" jsonb NOT NULL,
	"score" integer NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_user_id_book_id_pk" PRIMARY KEY("user_id","book_id"),
	CONSTRAINT "review_score" CHECK ("review"."score" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "review_audio" (
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"type" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_audio_user_id_book_id_pk" PRIMARY KEY("user_id","book_id")
);
--> statement-breakpoint
ALTER TABLE "family" ADD COLUMN "city" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "family_link" ADD CONSTRAINT "family_link_family_a_family_id_fk" FOREIGN KEY ("family_a") REFERENCES "public"."family"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_link" ADD CONSTRAINT "family_link_family_b_family_id_fk" FOREIGN KEY ("family_b") REFERENCES "public"."family"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_link_request" ADD CONSTRAINT "family_link_request_family_id_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_link_request" ADD CONSTRAINT "family_link_request_from_user_id_user_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_link_request" ADD CONSTRAINT "family_link_request_to_user_id_user_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading" ADD CONSTRAINT "reading_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading" ADD CONSTRAINT "reading_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_audio" ADD CONSTRAINT "review_audio_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_audio" ADD CONSTRAINT "review_audio_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "family_link_b_idx" ON "family_link" USING btree ("family_b");--> statement-breakpoint
CREATE INDEX "family_link_request_to_idx" ON "family_link_request" USING btree ("to_user_id");--> statement-breakpoint
CREATE INDEX "reading_book_idx" ON "reading" USING btree ("book_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reading_one_open" ON "reading" USING btree ("user_id","book_id") WHERE "reading"."finished_at" is null;--> statement-breakpoint
CREATE INDEX "review_book_idx" ON "review" USING btree ("book_id");