import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { book, list, listItem } from "@/db/schema";
import { clean, getShelf, householdIds, isUuid, UserError, visibleTo } from "./library";
import { groupWorks, sameWork } from "./title";

const mine = (userId: string, listId: string) => and(eq(list.id, listId), eq(list.ownerId, userId));

async function requireList(db: Db, userId: string, listId: string) {
  const [found] = isUuid(listId) ? await db.select().from(list).where(mine(userId, listId)) : [];
  if (!found) throw new UserError("Lista não encontrada.");
  return found;
}

function listName(name: string) {
  const value = clean(name, 80);
  if (!value) throw new UserError("Dê um nome para a lista.");
  return value;
}

/**
 * Minhas listas, com os livros que ainda posso ver (os meus e os da família). A lista é de obras: dois exemplares
 * do mesmo livro contam como um. bookIds tem todos os exemplares das obras da lista.
 */
export async function getLists(db: Db, userId: string) {
  const [lists, shelf, items] = await Promise.all([
    db.select().from(list).where(eq(list.ownerId, userId)).orderBy(asc(list.createdAt)),
    getShelf(db, userId),
    db
      .select({ listId: listItem.listId, id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl })
      .from(listItem)
      .innerJoin(list, eq(list.id, listItem.listId))
      .innerJoin(book, eq(book.id, listItem.bookId))
      .where(and(eq(list.ownerId, userId), visibleTo(userId, await householdIds(db, userId))))
      .orderBy(desc(listItem.addedAt), asc(book.title)),
  ]);
  return lists.map((l) => {
    const books = groupWorks(items.filter((i) => i.listId === l.id)).map((copies) => ({ ...copies[0]!, coverUrl: copies.find((c) => c.coverUrl)?.coverUrl ?? null }));
    return { id: l.id, name: l.name, books, bookIds: shelf.filter((s) => books.some((b) => b.id === s.id || sameWork(b, s))).map((s) => s.id) };
  });
}

export async function createList(db: Db, userId: string, name: string) {
  const [created] = await db.insert(list).values({ ownerId: userId, name: listName(name) }).returning({ id: list.id });
  return created!.id;
}

export async function renameList(db: Db, userId: string, listId: string, name: string) {
  await requireList(db, userId, listId);
  await db.update(list).set({ name: listName(name) }).where(mine(userId, listId));
}

export async function deleteList(db: Db, userId: string, listId: string) {
  await requireList(db, userId, listId);
  await db.delete(list).where(mine(userId, listId));
}

/** Põe ou tira livros da lista. Só entram livros que a pessoa pode ver. Tirar vale para todos os exemplares da obra. */
export async function setInList(db: Db, userId: string, listId: string, bookIds: string[], present: boolean) {
  await requireList(db, userId, listId);
  const picked = new Set(bookIds);
  const works = groupWorks(await getShelf(db, userId)).filter((copies) => copies.some((c) => picked.has(c.id)));
  const ids = works.flatMap((copies) => (present ? [copies.find((c) => picked.has(c.id))!.id] : copies.map((c) => c.id)));
  if (!ids.length) throw new UserError("Escolha pelo menos um livro.");
  if (present) await db.insert(listItem).values(ids.map((bookId) => ({ listId, bookId }))).onConflictDoNothing();
  else await db.delete(listItem).where(and(eq(listItem.listId, listId), inArray(listItem.bookId, ids)));
}
