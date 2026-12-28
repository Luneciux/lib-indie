import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { wish } from "@/db/schema";
import { cleanCoverUrl, isPhotoCover } from "./covers";
import { clean, getShelf, UserError } from "./library";
import { sameWork, titleKey } from "./title";

/** O que estas pessoas querem ler, do pedido mais novo ao mais antigo. Quem chama confere o que pode ser visto. */
export async function getWishes(db: Db, userIds: string[]) {
  if (!userIds.length) return [];
  return db.select().from(wish).where(inArray(wish.userId, userIds)).orderBy(desc(wish.createdAt), wish.title);
}

/** A minha lista, com a página do livro quando ele está na nossa estante. */
export async function getWishList(db: Db, userId: string) {
  const [wishes, shelf] = await Promise.all([getWishes(db, [userId]), getShelf(db, userId)]);
  return wishes.map(({ key, title, author, coverUrl }) => {
    const here = shelf.filter((b) => sameWork(b, { title, author }));
    const best = here.find((b) => !b.loan) ?? here[0];
    return { key, title, author, coverUrl: coverUrl ?? here.find((b) => b.coverUrl)?.coverUrl ?? null, ...(best && { href: `/livro/${best.id}` }) };
  });
}

export async function setWish(db: Db, userId: string, book: { title: string; author: string; coverUrl: string | null }, on: boolean) {
  const title = clean(book.title, 300);
  const key = titleKey(title);
  if (!key) throw new UserError("O livro precisa de um título.");
  if (!on) {
    await db.delete(wish).where(and(eq(wish.userId, userId), eq(wish.key, key)));
    return;
  }
  const coverUrl = book.coverUrl && isPhotoCover(book.coverUrl) ? book.coverUrl : cleanCoverUrl(book.coverUrl);
  await db.insert(wish).values({ userId, key, title, author: clean(book.author, 300), coverUrl }).onConflictDoNothing();
}
