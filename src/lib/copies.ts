import { desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { book, bookQueue, coverPhoto, resident } from "@/db/schema";
import { photoCover } from "./covers";
import { addBooks, getShelf, UserError, type NewBook } from "./library";
import { dropCopy } from "./merge";
import { findSame, type OwnedBook } from "./owned";
import { sameWork } from "./title";

export const MAX_COPIES = 20;

/** Os livros da minha casa: os meus e os de quem mora comigo. */
export async function getHomeBooks(db: Db, userId: string): Promise<OwnedBook[]> {
  const home = db.select({ id: resident.houseId }).from(resident).where(eq(resident.userId, userId));
  const [shelf, people] = await Promise.all([
    getShelf(db, userId),
    db.select({ id: resident.userId }).from(resident).where(inArray(resident.houseId, home)),
  ]);
  return shelf
    .filter((b) => b.ownerId === userId || people.some((p) => p.id === b.ownerId))
    .map(({ id, title, author, ownerId, ownerName }) => ({ id, title, author, owner: ownerName, isMine: ownerId === userId }));
}

/** again: a pessoa disse que tem outra cópia, além da que já está em casa. */
export type ImportBook = NewBook & { copies?: number; again?: boolean };

const count = (value: unknown) => Math.min(MAX_COPIES, Math.max(1, Math.trunc(Number(value)) || 1));

/** Põe livros na estante. O que já está em casa ou se repete na lista não entra de novo. */
export async function importBooks(db: Db, userId: string, inputs: ImportBook[]) {
  const owned = await getHomeBooks(db, userId);
  const works = inputs.map((i) => ({ ...i, author: i.author ?? "" }));
  const fresh = works.filter((w, at) => (w.again || !findSame(w, owned)) && works.findIndex((x) => sameWork(x, w)) === at);
  if (works.length && !fresh.length)
    throw new UserError(works.length === 1 ? "Este livro já está na sua casa." : "Esses livros já estão na sua casa.");
  return addBooks(db, userId, fresh.flatMap((w) => Array.from({ length: count(w.copies) }, () => w)));
}

/** Quantas cópias deste livro são minhas. Para diminuir, saem as mais novas que estão em casa, e o histórico delas fica. */
export async function setCopies(db: Db, userId: string, bookId: string, wanted: number) {
  if (!Number.isInteger(wanted) || wanted < 1 || wanted > MAX_COPIES) throw new UserError(`Escolha de 1 a ${MAX_COPIES} cópias.`);
  const shelf = (await getShelf(db, userId)).filter((b) => b.ownerId === userId);
  const kept = shelf.find((b) => b.id === bookId);
  if (!kept) throw new UserError("Só o dono pode dizer quantas cópias tem.");
  const others = shelf.filter((b) => b.id !== bookId && sameWork(b, kept));
  const change = wanted - 1 - others.length;

  await db.transaction(async (tx) => {
    if (change > 0) {
      const { title, author, isbn, coverUrl, coverCheckedAt, genre, themes, genreCheckedAt, houseOnly, privacy } = kept;
      const [photo] = await tx.select({ data: coverPhoto.data }).from(coverPhoto).where(eq(coverPhoto.bookId, bookId));
      const copies = Array.from({ length: change }, () => ({ id: crypto.randomUUID(), photo: crypto.randomUUID() }));
      await tx.insert(book).values(
        copies.map((c) => ({
          ...{ id: c.id, ownerId: userId, title, author, isbn, coverCheckedAt, genre, themes, genreCheckedAt, houseOnly, privacy },
          coverUrl: photo ? photoCover(c.photo) : coverUrl,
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
