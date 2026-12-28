-- A busca passou a cruzar o ISBN do Google com os outros catálogos: os livros sem capa entram na fila de novo.
UPDATE "book" SET "cover_checked_at" = NULL WHERE "cover_url" IS NULL;
