CREATE TABLE "family_viewer" (
	"family_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_at" timestamp with time zone,
	CONSTRAINT "family_viewer_family_id_user_id_pk" PRIMARY KEY("family_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "invite" ADD COLUMN "viewer" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "family_viewer" ADD CONSTRAINT "family_viewer_family_id_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_viewer" ADD CONSTRAINT "family_viewer_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "family_viewer_user_idx" ON "family_viewer" USING btree ("user_id");