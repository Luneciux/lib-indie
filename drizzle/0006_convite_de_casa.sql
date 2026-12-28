CREATE TABLE "house_invite" (
	"house_id" uuid NOT NULL,
	"from_user_id" text NOT NULL,
	"to_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "house_invite_house_id_to_user_id_pk" PRIMARY KEY("house_id","to_user_id")
);
--> statement-breakpoint
ALTER TABLE "house_invite" ADD CONSTRAINT "house_invite_house_id_house_id_fk" FOREIGN KEY ("house_id") REFERENCES "public"."house"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_invite" ADD CONSTRAINT "house_invite_from_user_id_user_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_invite" ADD CONSTRAINT "house_invite_to_user_id_user_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "house_invite_to_idx" ON "house_invite" USING btree ("to_user_id");