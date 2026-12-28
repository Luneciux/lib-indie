CREATE TABLE "house_request" (
	"user_id" text PRIMARY KEY NOT NULL,
	"house_id" uuid NOT NULL,
	"merge" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "house_only" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "resident" ADD COLUMN "is_owner" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "house_request" ADD CONSTRAINT "house_request_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_request" ADD CONSTRAINT "house_request_house_id_house_id_fk" FOREIGN KEY ("house_id") REFERENCES "public"."house"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "house_request_house_idx" ON "house_request" USING btree ("house_id");--> statement-breakpoint
CREATE UNIQUE INDEX "resident_one_owner_idx" ON "resident" USING btree ("house_id") WHERE "resident"."is_owner";--> statement-breakpoint
UPDATE "resident" SET "is_owner" = true WHERE "user_id" IN (
	SELECT DISTINCT ON (r."house_id") r."user_id"
	FROM "resident" r
	JOIN "user" u ON u."id" = r."user_id"
	JOIN "house" h ON h."id" = r."house_id"
	ORDER BY r."house_id", (h."owner_id" IS NOT DISTINCT FROM r."user_id") DESC, u."created_at", u."id"
);
