import { and, desc, eq } from "drizzle-orm";
import { cache } from "react";
import type { Db } from "@/db";
import { bookTaste } from "@/db/schema";
import { GENRES } from "./genres";
import { clean, UserError } from "./library";
import { titleKey } from "./title";

// O que a pessoa disse de cada sugestão. Só ela vê, e pode desfazer quando quiser.

/** more: "Mais assim". Sem ele: "Não é pra mim". */
export type Mark = { key: string; title: string; author: string; genre: string; more: boolean };

/** Do mais novo ao mais antigo. */
export const getMarks = cache(async (db: Db, userId: string): Promise<Mark[]> =>
  db.select({ key: bookTaste.key, title: bookTaste.title, author: bookTaste.author, genre: bookTaste.genre, more: bookTaste.more }).from(bookTaste).where(eq(bookTaste.userId, userId)).orderBy(desc(bookTaste.createdAt), bookTaste.title),
);

/** more null: desfaz. */
export async function setMark(db: Db, userId: string, book: { title: string; author: string; genre?: string }, more: boolean | null) {
  const title = clean(book.title, 300);
  const key = titleKey(title);
  if (!key) throw new UserError("O livro precisa de um título.");
  if (more === null) return void (await db.delete(bookTaste).where(and(eq(bookTaste.userId, userId), eq(bookTaste.key, key))));
  const values = { title, author: clean(book.author, 300), genre: GENRES.find((g) => g === book.genre) ?? "", more, createdAt: new Date() };
  await db.insert(bookTaste).values({ userId, key, ...values }).onConflictDoUpdate({ target: [bookTaste.userId, bookTaste.key], set: values });
}
