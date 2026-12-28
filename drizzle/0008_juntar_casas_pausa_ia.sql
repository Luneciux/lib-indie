CREATE TABLE "ai_pause" (
	"kind" text PRIMARY KEY NOT NULL,
	"until" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "house_invite" ADD COLUMN "merge" boolean DEFAULT false NOT NULL;