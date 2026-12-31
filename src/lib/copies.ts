import { desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { book, bookQueue, coverPhoto, resident } from "@/db/schema";
import { photoCover } from "./covers";
import { editBook } from "./house-edits";
import { addBooks, clean, getShelf, UserError, type NewBook, type Tx } from "./library";
import { dropCopy } from "./merge";
import { findSame, type OwnedBook } from "./owned";
import { sameWork } from "./title";

export const MAX_COPIES = 20;

export type HomeBook = OwnedBook & { ownerId: string };

/** Quem mora na minha casa, e eu. */
export async function getHomePeople(db: Db, userId: string): Promise<Set<string>> {
  const home = db.select({ id: resident.houseId }).from(resident).where(eq(resident.userId, userId));
  const people = await db.select({ id: resident.userId }).from(resident).where(inArray(resident.houseId, home));
  return new Set([userId, ...people.flatMap((p) => p.id ?? [])]);
}

/** Os livros da minha casa: os meus e os de quem mora comigo. */
export async function getHomeBooks(db: Db, userId: string): Promise<HomeBook[]> {
  const [shelf, people] = await Promise.all([getShelf(db, userId), getHomePeople(db, userId)]);
  return shelf
    .filter((b) => people.has(b.ownerId))
    .map(({ id, title, author, coverUrl, ownerId, ownerName, isMine }) => ({ id, title, author, coverUrl, ownerId, owner: ownerName, isMine }));
}

/** again: a pessoa disse que tem outra cópia, além da que já está em casa. */
export type ImportBook = NewBook & { copies?: number; again?: boolean };

const count = (value: unknown) => Math.min(MAX_COPIES, Math.max(1, Math.trunc(Number(value)) || 1));

/** Um livro de casa que muda de título ou autor durante a importação. */
export type BookFix = { bookId: string; title: string; author: string };

/** Corrige título e autor em todas as cópias da obra que são da mesma pessoa. O que falta, como a capa, é procurado de novo. */
async function fixBooks(tx: Tx, userId: string, fixes: BookFix[], owned: HomeBook[]) {
  for (const fix of fixes) {
    const title = clean(fix.title, 300);
    const target = owned.find((b) => b.id === fix.bookId);
    if (!target) throw new UserError("Só o dono e quem mora com ele podem mexer neste livro.");
    if (!title) throw new UserError("O livro precisa de um título.");
    const copies = owned.filter((b) => (b.ownerId === target.ownerId || (b.isMine && target.isMine)) && sameWork(b, target)).map((b) => b.id);
    for (const id of copies)
      await editBook(tx, userId, id, (inner) =>
        inner.update(book).set({ title, author: clean(fix.author, 300), coverCheckedAt: null, genreCheckedAt: null }).where(eq(book.id, id)),
      );
  }
}

/** Põe livros na estante. O que já está em casa ou se repete na lista não entra de novo. */
export async function importBooks(db: Db, userId: string, inputs: ImportBook[], fixes: BookFix[] = []) {
  const owned = await getHomeBooks(db, userId);
  const works = inputs.map((i) => ({ ...i, author: i.author ?? "" }));
  const fresh = works.filter((w, at) => (w.again || !findSame(w, owned)) && works.findIndex((x) => sameWork(x, w)) === at);
  if (works.length && !fresh.length)
    throw new UserError(works.length === 1 ? "Este livro já está na sua casa." : "Esses livros já estão na sua casa.");
  return db.transaction(async (tx) => {
    await fixBooks(tx, userId, fixes, owned);
    // Só correções, sem livro novo, também vale.
    if (!works.length && fixes.length) return [];
    return addBooks(tx, userId, fresh.flatMap((w) => Array.from({ length: count(w.copies) }, () => w)));
  });
}

/** Quantas cópias deste livro são minhas, ou da casa quando os livros são de todos. Para diminuir, saem as mais novas que estão em casa, e o histórico delas fica. */
export async function setCopies(db: Db, userId: string, bookId: string, wanted: number) {
  if (!Number.isInteger(wanted) || wanted < 1 || wanted > MAX_COPIES) throw new UserError(`Escolha de 1 a ${MAX_COPIES} cópias.`);
  const shelf = (await getShelf(db, userId)).filter((b) => b.isMine);
  const kept = shelf.find((b) => b.id === bookId);
  if (!kept) throw new UserError("Só o dono pode dizer quantas cópias tem.");
  const others = shelf.filter((b) => b.id !== bookId && sameWork(b, kept));
  const change = wanted - 1 - others.length;

  await db.transaction(async (tx) => {
    if (change > 0) {
      const { title, author, isbn, isbnCover, coverUrl, coverCheckedAt, genre, themes, genreCheckedAt, houseOnly, privacy } = kept;
      const [photo] = await tx.select({ data: coverPhoto.data }).from(coverPhoto).where(eq(coverPhoto.bookId, bookId));
      const copies = Array.from({ length: change }, () => ({ id: crypto.randomUUID(), photo: crypto.randomUUID() }));
      await tx.insert(book).values(
        copies.map((c) => ({
          ...{ id: c.id, ownerId: kept.ownerId, title, author, isbn, coverCheckedAt, genre, themes, genreCheckedAt, houseOnly, privacy },
          coverUrl: photo ? photoCover(c.photo) : coverUrl,
          // A foto copiada tem outro endereço, mas é a mesma capa.
          isbnCover: photo && isbnCover === coverUrl ? photoCover(c.photo) : isbnCover,
        })),
      );
      // Cada cópia guarda a sua foto da capa, porque apagar um livro apaga a foto dele.
      if (photo) await tx.insert(coverPhoto).values(copies.map((c) => ({ id: c.photo, bookId: c.id, data: photo.data })));
    }
    if (change < 0) {
      const home = others.filter((b) => !b.loan).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      if (home.length < -change) throw new UserError("Tem cópia emprestada. Dê baixa quando ela voltar, e depois mude o número.");
      for (const b of home.slice(0, -change)) {
        const line = await tx.select().from(bookQueue).where(eq(bookQueue.bookId, b.id)).orderBy(desc(bookQueue.createdAt));
        if (line.length) await tx.insert(bookQueue).values(line.map((q) => ({ ...q, bookId }))).onConflictDoNothing();
        await dropCopy(tx, b.id, bookId);
      }
    }
  });
}
