import { and, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { cache } from "react";
import type { Db } from "@/db";
import { book, bookChange, bookQueue, coverPhoto, loan, user, type BookPatch } from "@/db/schema";
import { isPhotoCover } from "./covers";
import { isUuid, ownedBy, sameHouse, UserError, type Book, type Tx } from "./library";

// Quem mora na mesma casa mexe nos livros uns dos outros. O dono recebe um aviso com o resumo e escolhe
// desfazer ou manter. Mudanças seguidas no mesmo livro viram um aviso só, que desfaz tudo até como era antes.
// Em uma casa com livros de todos, só a saída de um livro gera aviso, para quem o adicionou.
// Um livro tirado por outra pessoa some da estante (removedAt), mas só é apagado quando o dono confirma.

const FIELDS = ["title", "author", "genre", "themes", "notes", "coverUrl", "isbn"] as const;
type Field = (typeof FIELDS)[number];

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** A parte do aviso que diz que o livro mudou de dono. */
const passOf = ({ ownerId, houseOnly }: BookPatch): BookPatch => (ownerId ? { ownerId, houseOnly } : {});
const pick = (from: Pick<Book, Field>, fields: Field[]) => Object.fromEntries(fields.map((f) => [f, from[f]])) as BookPatch;

/** Muda um livro meu ou de quem mora comigo. Se não for meu, guarda como era e avisa o dono. */
export async function editBook(db: Db | Tx, userId: string, bookId: string, work: (tx: Tx, before: Book) => Promise<unknown>) {
  await db.transaction(async (tx) => {
    const mine = or(eq(book.ownerId, userId), and(sameHouse(userId), ne(book.privacy, "escondido")));
    const [found] = isUuid(bookId)
      ? await tx.select({ book, joint: sql<boolean>`${ownedBy(userId)}` }).from(book).innerJoin(user, eq(user.id, book.ownerId)).where(and(eq(book.id, bookId), isNull(book.removedAt), mine)).for("update", { of: book })
      : [];
    const before = found?.book;
    if (!before) throw new UserError("Só o dono e quem mora com ele podem mexer neste livro.");
    if (before.ownerId === userId) return void (await work(tx, before));

    const [photo] = await tx.select({ data: coverPhoto.data }).from(coverPhoto).where(eq(coverPhoto.bookId, bookId));
    await work(tx, before);
    const [after] = await tx.select().from(book).where(eq(book.id, bookId));
    // Livro da casa: quem mora nela é dono também. Só a saída dele espera quem adicionou.
    if (found.joint && !after!.removedAt) return;
    const [pending] = await tx.select().from(bookChange).where(eq(bookChange.bookId, bookId));
    // Vale como era antes da primeira mudança sem resposta. O que o dono mudou depois dela vale mais.
    const kept = pending ? FIELDS.filter((f) => f in pending.before && equal(before[f], pending.after[f])) : [];
    const base = { ...before, ...(pending && pick(pending.before as Book, kept)) };
    const changed = FIELDS.filter((f) => !equal(base[f], after![f]));
    // O aviso de que o livro mudou de dono continua até ele responder.
    const passed = Boolean(pending?.after.ownerId);
    if (!changed.length && !after!.removedAt && !passed) return void (await tx.delete(bookChange).where(eq(bookChange.bookId, bookId)));

    const oldPhoto = kept.includes("coverUrl") ? pending!.beforePhoto : (photo?.data ?? null);
    const values = {
      before: { ...pick(base, changed), ...(pending && passOf(pending.before)) },
      after: { ...pick(after!, changed), ...(pending && passOf(pending.after)) },
      beforePhoto: changed.includes("coverUrl") ? oldPhoto : null,
      byIds: [...new Set([...(pending?.byIds ?? []), userId])],
      updatedAt: new Date(),
    };
    await tx.insert(bookChange).values({ bookId, ...values }).onConflictDoUpdate({ target: bookChange.bookId, set: values });
  });
}

/** O que mudaram nos meus livros e eu ainda não respondi. */
export const getBookChanges = cache(async (db: Db, userId: string) => {
  const rows = await db
    .select({
      bookId: book.id,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      removed: book.removedAt,
      before: bookChange.before,
      after: bookChange.after,
      byIds: bookChange.byIds,
    })
    .from(bookChange)
    .innerJoin(book, eq(book.id, bookChange.bookId))
    .where(eq(book.ownerId, userId))
    .orderBy(desc(bookChange.updatedAt));
  if (!rows.length) return [];
  const people = await db.query.user.findMany({ columns: { id: true, name: true }, where: (u, { inArray }) => inArray(u.id, rows.flatMap((r) => r.byIds)) });
  return rows.map(({ byIds, before, after, removed, ...b }) => ({
    ...b,
    removed: removed !== null,
    by: byIds.map((id) => people.find((p) => p.id === id)?.name ?? "Alguém que morava com você").join(" e "),
    lines: summary(before, after),
    /** recebido: passaram o livro para mim. devolvido: passei, e a pessoa disse que não é dela. */
    passed: before.ownerId ? ("recebido" as const) : after.ownerId ? ("devolvido" as const) : null,
    /** A capa de antes, para comparar. Sem mudança na capa, undefined. */
    oldCover: before.coverUrl,
  }));
});

const LABELS: Record<Exclude<Field, "coverUrl">, string> = { title: "Título", author: "Autor", genre: "Gênero", themes: "Temas", notes: "Anotações", isbn: "ISBN" };

export function summary(before: BookPatch, after: BookPatch) {
  const show = (value: unknown) => {
    const text = Array.isArray(value) ? value.join(", ") : String(value ?? "");
    return text.length > 160 ? `${text.slice(0, 160)}…` : text;
  };
  return (Object.keys(LABELS) as (keyof typeof LABELS)[])
    .filter((f) => f in before)
    .map((f) => ({ label: LABELS[f], from: show(before[f]), to: show(after[f]) }));
}

/** Mantém tudo que só mudou. Livro tirado da estante ou que mudou de dono continua esperando uma resposta só dele. */
export async function keepAllChanges(db: Db, userId: string) {
  const mine = db.select({ id: book.id }).from(book).where(and(eq(book.ownerId, userId), isNull(book.removedAt)));
  await db.delete(bookChange).where(and(inArray(bookChange.bookId, mine), sql`${bookChange.after}->>'ownerId' is null`));
}

/** Só o dono responde. Desfazer não mexe no que ele mesmo já mudou depois. */
export async function answerChange(db: Db, userId: string, bookId: string, undo: boolean) {
  await db.transaction(async (tx) => {
    const [row] = isUuid(bookId)
      ? await tx
          .select({ book, change: bookChange })
          .from(bookChange)
          .innerJoin(book, eq(book.id, bookChange.bookId))
          .where(and(eq(book.id, bookId), eq(book.ownerId, userId)))
          .for("update")
      : [];
    if (!row) throw new UserError("Este aviso já foi respondido.");
    const { change } = row;
    if (!undo && row.book.removedAt) return void (await tx.delete(book).where(eq(book.id, bookId)));
    // Tiraram da estante antes de ele dizer se o livro é dele: primeiro o livro volta, e a pergunta continua.
    if (undo && row.book.removedAt && change.before.ownerId) return void (await tx.update(book).set({ removedAt: null }).where(eq(book.id, bookId)));
    if (undo) {
      const back = pick(change.before as Book, FIELDS.filter((f) => f in change.before && equal(row.book[f], change.after[f])));
      const url = back.coverUrl;
      if (url !== undefined) {
        await tx.delete(coverPhoto).where(eq(coverPhoto.bookId, bookId));
        if (url && isPhotoCover(url) && change.beforePhoto)
          await tx.insert(coverPhoto).values({ id: url.split("/").pop()!, bookId, data: change.beforePhoto });
      }
      await tx.update(book).set({ ...back, ...(back.isbn && { isbnCover: null }), removedAt: null }).where(eq(book.id, bookId));
      if (change.before.ownerId) return void (await giveBack(tx, userId, bookId, change.before.ownerId, change.before.houseOnly ?? false));
    }
    await tx.delete(bookChange).where(eq(bookChange.bookId, bookId));
  });
}

/** O livro que me passaram não é meu: volta para quem passou, que recebe um aviso. */
async function giveBack(tx: Tx, userId: string, bookId: string, toUserId: string, houseOnly: boolean) {
  const [to] = await tx.select({ id: user.id }).from(user).where(eq(user.id, toUserId));
  if (!to) throw new UserError("Quem passou o livro não tem mais conta. Se não for seu, tire da biblioteca.");
  await tx.update(book).set({ ownerId: toUserId, houseOnly }).where(eq(book.id, bookId));
  // O livro que "estava com" quem passou está em casa: não era empréstimo.
  await tx.delete(loan).where(and(eq(loan.bookId, bookId), eq(loan.borrowerId, toUserId), isNull(loan.returnedAt)));
  await tx.delete(bookQueue).where(and(eq(bookQueue.bookId, bookId), eq(bookQueue.userId, toUserId)));
  await tx
    .update(bookChange)
    .set({ byIds: [userId], before: {}, after: { ownerId: toUserId }, beforePhoto: null, updatedAt: new Date() })
    .where(eq(bookChange.bookId, bookId));
}
