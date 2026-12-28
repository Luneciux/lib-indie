import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import type { Db } from "@/db";
import { book, bookQueue, loan, loanRule, user } from "@/db/schema";
import { isLate, RETURN_DAYS } from "./dates";
import { getBook, getBorrowed, householdIds, UserError, visibleTo } from "./library";

// Fila de quem quer ler, pedido de volta e prazo. Tudo aparece dentro do app, quando a pessoa abre.

// ---- Prazo ----

/** Em quantos dias os meus livros devem voltar, quando o empréstimo não tem data. */
export async function getReturnDays(db: Db, userId: string) {
  const [rule] = await db.select().from(loanRule).where(eq(loanRule.userId, userId));
  return rule?.days ?? RETURN_DAYS;
}

export async function setReturnDays(db: Db, userId: string, days: number) {
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new UserError("Escolha de 1 a 365 dias.");
  await db.insert(loanRule).values({ userId, days }).onConflictDoUpdate({ target: loanRule.userId, set: { days } });
}

// ---- Pedido de volta ----

async function requireLoan(db: Db, userId: string, bookId: string) {
  const found = await getBook(db, userId, bookId);
  if (!found) throw new UserError("Livro não encontrado.");
  if (!found.loan) throw new UserError("Este livro já voltou para casa.");
  return { ...found, loan: found.loan };
}

/** O aviso fica na tela inicial de quem está com o livro até ele voltar. */
export async function recallBook(db: Db, userId: string, bookId: string) {
  const { loan: open } = await requireLoan(db, userId, bookId);
  if (open.borrowerId === userId) throw new UserError("O livro está com você.");
  await db.update(loan).set({ recalledAt: new Date(), recalledBy: userId }).where(and(eq(loan.id, open.id), isNull(loan.returnedAt)));
}

export async function cancelRecall(db: Db, userId: string, bookId: string) {
  const { loan: open, isMine } = await requireLoan(db, userId, bookId);
  if (!isMine && open.recalledBy !== userId) throw new UserError("Só quem pediu ou o dono do livro pode cancelar.");
  await db.update(loan).set({ recalledAt: null, recalledBy: null }).where(eq(loan.id, open.id));
}

// ---- Fila ----

/** Quem pediu para ler, em ordem. Quem saiu da família do dono do livro perde o lugar. */
export async function getQueue(db: Db, target: { id: string; ownerId: string }) {
  return db
    .select({ id: user.id, name: user.name, image: user.image, since: bookQueue.createdAt })
    .from(bookQueue)
    .innerJoin(user, eq(user.id, bookQueue.userId))
    .where(and(eq(bookQueue.bookId, target.id), inArray(bookQueue.userId, await householdIds(db, target.ownerId))))
    .orderBy(asc(bookQueue.createdAt), asc(user.id));
}

export async function joinQueue(db: Db, userId: string, bookId: string) {
  const found = await getBook(db, userId, bookId);
  if (!found) throw new UserError("Livro não encontrado.");
  if (found.loan?.borrowerId === userId) throw new UserError("O livro já está com você.");
  if (found.isMine && !found.loan) throw new UserError("O livro é seu e está em casa.");
  await db.insert(bookQueue).values({ bookId, userId }).onConflictDoNothing();
}

/** Sai da fila. O dono do livro também pode tirar alguém. */
export async function leaveQueue(db: Db, userId: string, bookId: string, targetId = userId) {
  if (targetId !== userId && !(await getBook(db, userId, bookId))?.isMine) throw new UserError("Só o dono do livro pode tirar alguém da fila.");
  await db.delete(bookQueue).where(and(eq(bookQueue.bookId, bookId), eq(bookQueue.userId, targetId)));
}

// ---- Avisos ----

export const getLoanNotices = cache(async (db: Db, userId: string) => {
  const household = await householdIds(db, userId);
  const recaller = alias(user, "recaller");
  const queued = { bookId: bookQueue.bookId, id: user.id, name: user.name };
  const [borrowed, recalls, waiting, mine] = await Promise.all([
    getBorrowed(db, userId),
    db
      .select({ bookId: loan.bookId, name: recaller.name })
      .from(loan)
      .leftJoin(recaller, eq(recaller.id, loan.recalledBy))
      .where(and(eq(loan.borrowerId, userId), isNull(loan.returnedAt), isNotNull(loan.recalledAt))),
    // Os livros em que estou na fila e que já voltaram.
    db
      .select({ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl, ownerId: book.ownerId, ownerName: user.name })
      .from(bookQueue)
      .innerJoin(book, eq(book.id, bookQueue.bookId))
      .innerJoin(user, eq(user.id, book.ownerId))
      .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
      .where(and(eq(bookQueue.userId, userId), isNull(loan.id), visibleTo(userId, household))),
    // Os meus livros que estão em casa e alguém quer ler.
    db
      .select({ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl })
      .from(book)
      .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
      .where(and(eq(book.ownerId, userId), isNull(loan.id), inArray(book.id, db.select({ id: bookQueue.bookId }).from(bookQueue)))),
  ]);
  const ids = [...borrowed, ...waiting, ...mine].map((b) => b.id);
  const lines = ids.length
    ? await db
        .select(queued)
        .from(bookQueue)
        .innerJoin(user, eq(user.id, bookQueue.userId))
        .where(inArray(bookQueue.bookId, ids))
        .orderBy(asc(bookQueue.createdAt), asc(user.id))
    : [];
  const line = (id: string) => lines.filter((q) => q.bookId === id);

  const returns = borrowed
    .map((b) => {
      const recall = recalls.find((r) => r.bookId === b.id);
      return {
        ...b,
        late: isLate(b.dueOn),
        days: Math.floor((Date.now() - b.lentAt.getTime()) / 86_400_000),
        recalledBy: recall ? (recall.name ?? "A família") : null,
        next: line(b.id)[0]?.name ?? null,
      };
    })
    .filter((b) => b.late || b.recalledBy);
  const turns = waiting.filter((b) => line(b.id)[0]?.id === userId);
  const wanted = mine.flatMap((b) => {
    const others = line(b.id).filter((q) => household.includes(q.id));
    return others.length ? [{ ...b, first: others[0]!.name, more: others.length - 1 }] : [];
  });
  return { returns, turns, wanted, count: returns.length + turns.length + wanted.length };
});

export type LoanNotices = Awaited<ReturnType<typeof getLoanNotices>>;
