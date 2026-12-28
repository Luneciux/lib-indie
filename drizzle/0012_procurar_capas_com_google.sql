-- O Google Livros foi ligado: os livros que ficaram sem capa entram na fila de novo.
UPDATE "book" SET "cover_checked_at" = NULL WHERE "cover_url" IS NULL;
