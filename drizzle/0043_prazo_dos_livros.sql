ALTER TABLE "roadmap" ADD COLUMN "books_ends_on" date;--> statement-breakpoint
-- Os planos que já existem ficam com o prazo que o ritmo dava até aqui.
UPDATE "roadmap" SET "books_ends_on" = "starts_on" + GREATEST(1, round((SELECT count(*) FROM "roadmap_book" b WHERE b."roadmap_id" = "roadmap"."id") * 28.0 / "pace"))::int - 1 WHERE "pace" IS NOT NULL;
