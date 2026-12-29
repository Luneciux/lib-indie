import { getDb } from "@/db";
import { isPhotoCover } from "./covers";
import { isbnByCover } from "./cover-isbn";
import { fillIsbn, photoOf } from "./library";

/** Acha o ISBN pela capa e guarda no livro. */
export async function findIsbn(book: { id: string; title: string; author: string; coverUrl: string | null }): Promise<string | null> {
  if (!book.coverUrl) return null;
  const photo = isPhotoCover(book.coverUrl) ? await photoOf(getDb(), book.id) : null;
  const isbn = await isbnByCover({ ...book, coverUrl: book.coverUrl }, photo);
  await fillIsbn(getDb(), book.id, book.coverUrl, isbn);
  return isbn;
}
