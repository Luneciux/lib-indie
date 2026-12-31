import { and, asc, eq, gt, inArray, isNotNull, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import type { Db } from "@/db";
import { book, bookQueue, loan, loanRule, user } from "@/db/schema";
import { isLate, RETURN_DAYS } from "./dates";
import { getBook, getBorrowed, getCoOwners, getFriends, householdIds, isUuid, UserError, visibleTo, ownedBy } from "./library";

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

/** Livro de um amigo, ou da casa de livros de todos em que ele mora, que ele deixa ver, para eu pedir emprestado. */
const fromFriend = (friends: string[]) => and(inArray(book.ownerId, friends), isNull(book.removedAt), ne(book.privacy, "escondido"), eq(book.houseOnly, false));
const friendIds = async (db: Db, userId: string) => (await getFriends(db, userId)).map((f) => f.id);
const coOwners = async (db: Db, userId: string) => (await getCoOwners(db, [userId])).get(userId)!;
/** Os amigos de quem divide os livros com esta pessoa, e os dela. */
const houseFriendIds = async (db: Db, userId: string) => (await Promise.all((await coOwners(db, userId)).map((id) => friendIds(db, id)))).flat();
/** Quem pode pedir um livro desta pessoa: a família e os amigos dela e, se os livros da casa são de todos, os amigos de quem mora ali. */
const mayAsk = async (db: Db, ownerId: string) => (await Promise.all([householdIds(db, ownerId), houseFriendIds(db, ownerId)])).flat();

/** Os livros que pedi e ainda não peguei. */
export async function getMyRequests(db: Db, userId: string) {
  return (await db.select({ id: bookQueue.bookId }).from(bookQueue).where(eq(bookQueue.userId, userId))).map((r) => r.id);
}

/** Quem pediu para ler, em ordem. Quem deixou de ser da família ou amigo do dono do livro perde o lugar. */
export async function getQueue(db: Db, target: { id: string; ownerId: string }) {
  return db
    .select({ id: user.id, name: user.name, image: user.image, since: bookQueue.createdAt })
    .from(bookQueue)
    .innerJoin(user, eq(user.id, bookQueue.userId))
    .where(and(eq(bookQueue.bookId, target.id), inArray(bookQueue.userId, await mayAsk(db, target.ownerId))))
    .orderBy(asc(bookQueue.createdAt), asc(user.id));
}

export async function joinQueue(db: Db, userId: string, bookId: string) {
  const found = await getBook(db, userId, bookId);
  if (!found) {
    const [theirs] = isUuid(bookId)
      ? await db
          .select({ borrowerId: loan.borrowerId })
          .from(book)
          .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
          .where(and(eq(book.id, bookId), fromFriend([...(await getCoOwners(db, await friendIds(db, userId))).values()].flat())))
      : [];
    if (!theirs) throw new UserError("Livro não encontrado.");
    if (theirs.borrowerId === userId) throw new UserError("O livro já está com você.");
    await db.insert(bookQueue).values({ bookId, userId }).onConflictDoNothing();
    return;
  }
  if (found.loan?.borrowerId === userId) throw new UserError("O livro já está com você.");
  if (found.isMine && !found.loan) throw new UserError("O livro já é seu e está em casa.");
  await db.insert(bookQueue).values({ bookId, userId }).onConflictDoNothing();
}

/** Sai da fila. O dono do livro também pode tirar alguém. */
export async function leaveQueue(db: Db, userId: string, bookId: string, targetId = userId) {
  if (targetId !== userId && !(await getBook(db, userId, bookId))?.isMine) throw new UserError("Só o dono do livro pode tirar alguém da fila.");
  await db.delete(bookQueue).where(and(eq(bookQueue.bookId, bookId), eq(bookQueue.userId, targetId)));
}

// ---- Avisos ----

export const getLoanNotices = cache(async (db: Db, userId: string) => {
  const [household, friends, askers, owners] = await Promise.all([householdIds(db, userId), getFriends(db, userId), houseFriendIds(db, userId), coOwners(db, userId)]);
  const homes = await getCoOwners(db, friends.map((f) => f.id));
  const recaller = alias(user, "recaller");
  const past = alias(loan, "past");
  const queued = { bookId: bookQueue.bookId, id: user.id, name: user.name };
  const [borrowed, recalls, waiting, mine] = await Promise.all([
    getBorrowed(db, userId),
    db
      .select({ bookId: loan.bookId, name: recaller.name })
      .from(loan)
      .leftJoin(recaller, eq(recaller.id, loan.recalledBy))
      .where(and(eq(loan.borrowerId, userId), isNull(loan.returnedAt), isNotNull(loan.recalledAt))),
    // Os livros em que estou na fila e que estão em casa: os que voltaram, ou que eu pedi sem ninguém estar com eles.
    db
      .select({
        id: book.id,
        title: book.title,
        author: book.author,
        coverUrl: book.coverUrl,
        ownerId: book.ownerId,
        ownerName: user.name,
        /** Pedi com o livro em casa: ele não voltou de ninguém desde então. */
        asked: sql<boolean>`${notExists(db.select({ id: past.id }).from(past).where(and(eq(past.bookId, bookQueue.bookId), gt(past.returnedAt, bookQueue.createdAt))))}`,
      })
      .from(bookQueue)
      .innerJoin(book, eq(book.id, bookQueue.bookId))
      .innerJoin(user, eq(user.id, book.ownerId))
      .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
      .where(and(eq(bookQueue.userId, userId), isNull(loan.id), or(visibleTo(userId, household), fromFriend([...homes.values()].flat())))),
    // Os meus livros que alguém quer ler.
    db
      .select({ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl, holderId: loan.borrowerId, holder: loan.borrowerName })
      .from(book)
      .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
      .where(and(ownedBy(userId), isNull(book.removedAt), inArray(book.id, db.select({ id: bookQueue.bookId }).from(bookQueue)))),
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
  const turns = waiting.filter((b) => line(b.id)[0]?.id === userId).map((b) => {
    if (household.includes(b.ownerId)) return { ...b, friend: false };
    // O livro pode ser de quem mora com o amigo: eu só fico sabendo do amigo.
    const via = friends.find((f) => f.id === b.ownerId) ?? friends.find((f) => homes.get(f.id)!.includes(b.ownerId))!;
    return { ...b, ownerId: via.id, ownerName: via.name, friend: true };
  });
  const wanted = mine.flatMap((b) => {
    // Com o livro emprestado, a família vê a fila na página dele. O amigo só tem este aviso.
    const others = line(b.id).filter((q) => q.id !== userId && (askers.includes(q.id) || (!b.holder && household.includes(q.id))));
    return others.length ? [{ ...b, first: others[0]!.name, firstId: others[0]!.id, /** Está em casa e dá para emprestar daqui mesmo. */ canLend: !b.holder && !owners.includes(others[0]!.id), more: others.length - 1 }] : [];
  });
  return { returns, turns, wanted, count: returns.length + turns.length + wanted.length };
});

export type LoanNotices = Awaited<ReturnType<typeof getLoanNotices>>;
