CREATE TABLE "family_house" (
	"family_id" uuid NOT NULL,
	"house_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "family_house_family_id_house_id_pk" PRIMARY KEY("family_id","house_id")
);
--> statement-breakpoint
CREATE TABLE "friend_request" (
	"from_user_id" text NOT NULL,
	"to_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "friend_request_from_user_id_to_user_id_pk" PRIMARY KEY("from_user_id","to_user_id")
);
--> statement-breakpoint
CREATE TABLE "resident" (
	"user_id" text PRIMARY KEY NOT NULL,
	"house_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "house" DROP CONSTRAINT "house_family_id_family_id_fk";
--> statement-breakpoint
ALTER TABLE "house" DROP CONSTRAINT "house_owner_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "family_member" DROP CONSTRAINT "family_member_pkey";--> statement-breakpoint
ALTER TABLE "family_member" ADD CONSTRAINT "family_member_user_id_family_id_pk" PRIMARY KEY("user_id","family_id");--> statement-breakpoint
ALTER TABLE "person" ADD COLUMN "family_id" uuid;--> statement-breakpoint
ALTER TABLE "family_house" ADD CONSTRAINT "family_house_family_id_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_house" ADD CONSTRAINT "family_house_house_id_house_id_fk" FOREIGN KEY ("house_id") REFERENCES "public"."house"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_request" ADD CONSTRAINT "friend_request_from_user_id_user_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_request" ADD CONSTRAINT "friend_request_to_user_id_user_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resident" ADD CONSTRAINT "resident_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resident" ADD CONSTRAINT "resident_house_id_house_id_fk" FOREIGN KEY ("house_id") REFERENCES "public"."house"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "family_house_house_idx" ON "family_house" USING btree ("house_id");--> statement-breakpoint
CREATE INDEX "friend_request_to_idx" ON "friend_request" USING btree ("to_user_id");--> statement-breakpoint
CREATE INDEX "resident_house_idx" ON "resident" USING btree ("house_id");--> statement-breakpoint
ALTER TABLE "house" ADD CONSTRAINT "house_family_id_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house" ADD CONSTRAINT "house_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_family_id_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "resident" ("user_id", "house_id") SELECT "user_id", "house_id" FROM "family_member" WHERE "house_id" IS NOT NULL;--> statement-breakpoint
INSERT INTO "resident" ("user_id", "house_id") SELECT "owner_id", "id" FROM "house" WHERE "owner_id" IS NOT NULL ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "family_house" ("family_id", "house_id", "created_at") SELECT "family_id", "id", "created_at" FROM "house" WHERE "family_id" IS NOT NULL;--> statement-breakpoint
UPDATE "person" SET "family_id" = m."family_id" FROM "family_member" m WHERE m."user_id" = "person"."owner_id" AND "person"."in_family";
