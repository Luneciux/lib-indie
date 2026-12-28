ALTER TABLE "book" ADD COLUMN "genre" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "themes" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "genre_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "privacy" text DEFAULT 'aberto' NOT NULL;