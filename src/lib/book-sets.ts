import { and, asc, eq, inArray, notExists } from "drizzle-orm";
import type { Db } from "@/db";
import { bookSet, bookSetItem } from "@/db/schema";
import { getHomeBooks } from "./copies";
import { clean, getShelf, UserError, type Tx } from "./library";
import { sameWork } from "./title";

// Box, coleções e continuações. Quem pode mexer no livro (o dono e quem mora com ele) monta o conjunto só com livros
// da própria casa. Quem vê os livros vê o conjunto, sem os que não pode ver.

const KINDS = ["box", "colecao", "serie"] as const;
export type SetKind = (typeof KINDS)[number];
export type SetInput = { name: string; kind: string; bookIds: string[] };
export const MAX_IN_SET = 60;

/** O conjunto deste livro, na ordem. Vale também se quem está nele é outro exemplar da mesma obra. */
export async function getBookSet(db: Db, userId: string, target: { id: string; title: string; author: string }) {
  const shelf = await getShelf(db, userId);
  const copies = shelf.filter((b) => b.id === target.id || sameWork(b, target)).map((b) => b.id);
  if (!copies.length) return null;
  const mine = await db.select().from(bookSetItem).where(inArray(bookSetItem.bookId, copies));
  const found = mine.find((i) => i.bookId === target.id) ?? mine[0];
  if (!found) return null;
  const [[set], items] = await Promise.all([
    db.select().from(bookSet).where(eq(bookSet.id, found.setId)),
    db.select().from(bookSetItem).where(eq(bookSetItem.setId, found.setId)).orderBy(asc(bookSetItem.position)),
  ]);
  const books = items.flatMap((i) => {
    const b = shelf.find((x) => x.id === i.bookId);
    return b ? [{ id: b.id, title: b.title, author: b.author, coverUrl: b.coverUrl, current: b.id === found.bookId }] : [];
  });
  return { id: set!.id, name: set!.name, kind: set!.kind as SetKind, books };
}

export const dropEmptySets = (tx: Tx, ids: string[]) =>
  tx.delete(bookSet).where(and(inArray(bookSet.id, ids), notExists(tx.select().from(bookSetItem).where(eq(bookSetItem.setId, bookSet.id)))));

/** Monta ou muda o conjunto de um livro. A ordem é a dos bookIds. Um livro que estava em outro conjunto vem para este. */
export async function saveBookSet(db: Db, userId: string, bookId: string, input: SetInput) {
  const name = clean(input.name, 120);
  if (!name) throw new UserError("Dê um nome para o conjunto.");
  const kind = KINDS.find((k) => k === input.kind);
  if (!kind) throw new UserError("Escolha se é um box, uma coleção ou uma série.");
  const home = new Set((await getHomeBooks(db, userId)).map((b) => b.id));
  const ids = [...new Set(input.bookIds)];
  if (!home.has(bookId) || ids.some((id) => !home.has(id))) throw new UserError("Só dá para juntar livros da sua casa.");
  if (ids.length < 2) throw new UserError("Escolha pelo menos dois livros.");
  if (ids.length > MAX_IN_SET) throw new UserError(`São no máximo ${MAX_IN_SET} livros por conjunto.`);

  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(bookSetItem).where(eq(bookSetItem.bookId, bookId));
    const setId = before?.setId ?? (await tx.insert(bookSet).values({ name, kind }).returning({ id: bookSet.id }))[0]!.id;
    await tx.update(bookSet).set({ name, kind }).where(eq(bookSet.id, setId));
    // Livro que não vejo, como o que outra pessoa escondeu, continua no conjunto, no fim.
    const old = await tx.select().from(bookSetItem).where(eq(bookSetItem.setId, setId)).orderBy(asc(bookSetItem.position));
    const unseen = old.filter((i) => !home.has(i.bookId)).map((i) => i.bookId);
    const moved = await tx.delete(bookSetItem).where(inArray(bookSetItem.bookId, [...ids, ...old.map((i) => i.bookId)])).returning({ setId: bookSetItem.setId });
    await tx.insert(bookSetItem).values([...ids, ...unseen].map((id, position) => ({ bookId: id, setId, position })));
    await dropEmptySets(tx, [...new Set(moved.map((m) => m.setId))].concat(setId));
  });
}

/** Desfaz o conjunto. Os livros continuam na estante. */
export async function removeBookSet(db: Db, userId: string, bookId: string) {
  if (!(await getHomeBooks(db, userId)).some((b) => b.id === bookId)) throw new UserError("Só quem é da casa pode mudar isso.");
  await db.delete(bookSet).where(inArray(bookSet.id, db.select({ id: bookSetItem.setId }).from(bookSetItem).where(eq(bookSetItem.bookId, bookId))));
}
