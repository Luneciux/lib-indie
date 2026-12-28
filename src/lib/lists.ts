import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { book, list, listItem } from "@/db/schema";
import { clean, getShelf, householdIds, isUuid, UserError, visibleTo } from "./library";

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

/** Minhas listas, com os livros que ainda posso ver (os meus e os da família). */
export async function getLists(db: Db, userId: string) {
  const [lists, items] = await Promise.all([
    db.select().from(list).where(eq(list.ownerId, userId)).orderBy(asc(list.createdAt)),
    db
      .select({ listId: listItem.listId, id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl })
      .from(listItem)
      .innerJoin(list, eq(list.id, listItem.listId))
      .innerJoin(book, eq(book.id, listItem.bookId))
      .where(and(eq(list.ownerId, userId), visibleTo(userId, await householdIds(db, userId))))
      .orderBy(desc(listItem.addedAt), asc(book.title)),
  ]);
  return lists.map((l) => ({ id: l.id, name: l.name, books: items.filter((i) => i.listId === l.id) }));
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

/** Põe ou tira livros da lista. Só entram livros que a pessoa pode ver. */
export async function setInList(db: Db, userId: string, listId: string, bookIds: string[], present: boolean) {
  await requireList(db, userId, listId);
  const visible = new Set((await getShelf(db, userId)).map((b) => b.id));
  const ids = [...new Set(bookIds)].filter((id) => visible.has(id));
  if (!ids.length) throw new UserError("Escolha pelo menos um livro.");
  if (present) await db.insert(listItem).values(ids.map((bookId) => ({ listId, bookId }))).onConflictDoNothing();
  else await db.delete(listItem).where(and(eq(listItem.listId, listId), inArray(listItem.bookId, ids)));
}
