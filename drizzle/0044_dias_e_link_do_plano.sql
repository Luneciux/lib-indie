CREATE TABLE "roadmap_day" (
	"roadmap_id" uuid NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "roadmap_day_roadmap_id_day_pk" PRIMARY KEY("roadmap_id","day")
);
--> statement-breakpoint
ALTER TABLE "roadmap" ADD COLUMN "share_code" text;--> statement-breakpoint
ALTER TABLE "roadmap_day" ADD CONSTRAINT "roadmap_day_roadmap_id_roadmap_id_fk" FOREIGN KEY ("roadmap_id") REFERENCES "public"."roadmap"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap" ADD CONSTRAINT "roadmap_share_code_unique" UNIQUE("share_code");