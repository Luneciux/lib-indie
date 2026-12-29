import { and, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import type { Db } from "@/db";
import { checkin, reading } from "@/db/schema";
import { badgesOf, newBadges, POINTS, wonByKey } from "./badges";
import { dayCheckinId, deleteCheckin, getStats, getWeek } from "./checkins";
import { dayOf, today } from "./dates";
import { getBook, UserError } from "./library";
import { getCopies } from "./reading";

// Terminar um livro: a leitura fecha, o dia entra na sequência e as badges ficam guardadas para a festa.

const NOTE = "Terminei o livro";
/** Quem nunca marcou nada do livro ganha uma leitura que começa um instante antes do fim. */
const INSTANT = 1;
/** Dois toques seguidos no botão são um fim só. */
const TWICE = 60_000;

/** O check-in do dia em que a pessoa terminou o livro. */
export const finishCheckinId = (userId: string, bookId: string, at: Date) => dayCheckinId(userId, dayOf(at), `fim:${bookId}`);

export async function finishBook(db: Db, userId: string, bookId: string) {
  const book = await getBook(db, userId, bookId);
  if (!book) throw new UserError("Livro não encontrado.");
  const ids = (await getCopies(db, userId, book)).map((c) => c.id);
  const mine = and(eq(reading.userId, userId), inArray(reading.bookId, ids));
  const now = new Date();
  const before = badgesOf(await getStats(db, userId));

  const closed = await db.update(reading).set({ finishedAt: now }).where(and(mine, isNull(reading.finishedAt))).returning({ bookId: reading.bookId });
  let read = closed[0]?.bookId;
  if (!read) {
    const ended = await db.select({ at: reading.finishedAt }).from(reading).where(and(mine, isNotNull(reading.finishedAt)));
    const last = Math.max(0, ...ended.map((r) => r.at!.getTime()));
    if (now.getTime() - last < TWICE) return;
    // Os check-ins do livro dizem quando a leitura começou de verdade.
    const logs = await db.select({ at: checkin.createdAt }).from(checkin).where(and(eq(checkin.userId, userId), inArray(checkin.bookId, ids)));
    const first = Math.min(now.getTime() - INSTANT, ...logs.map((l) => l.at.getTime()).filter((at) => at > last));
    await db.insert(reading).values({ userId, bookId, startedAt: new Date(first), finishedAt: now });
    read = bookId;
  }

  const id = finishCheckinId(userId, read, now);
  await db.insert(checkin).values({ id, userId, bookId: read, day: today(), note: NOTE }).onConflictDoNothing();
  const won = newBadges(before, badgesOf(await getStats(db, userId)));
  if (won.length) await db.update(checkin).set({ won: won.map((b) => b.key) }).where(eq(checkin.id, id));
}

/** A leitura que o "terminei" criou inteira, sem começo marcado antes. */
export const bornFinished = (r: { startedAt: Date; finishedAt: Date | null }) => r.finishedAt !== null && r.finishedAt.getTime() - r.startedAt.getTime() <= INSTANT;

/** Desfez o fim: o dia que ele marcou também sai. */
export async function forgetFinish(db: Db, userId: string, readings: { bookId: string; finishedAt: Date | null }[]) {
  for (const r of readings) if (r.finishedAt) await deleteCheckin(db, userId, finishCheckinId(userId, r.bookId, r.finishedAt));
}

/** Os números da última vez que terminei o livro, para a tela da festa. */
export async function getFinish(db: Db, userId: string, target: { title: string; author: string }) {
  const ids = (await getCopies(db, userId, target)).map((c) => c.id);
  if (!ids.length) return null;
  const ended = (await db.select().from(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, ids), isNotNull(reading.finishedAt))))
    .map((r) => ({ ...r, finishedAt: r.finishedAt! }))
    .filter((r) => r.finishedAt > r.startedAt)
    .sort((a, b) => b.finishedAt.getTime() - a.finishedAt.getTime());
  const last = ended[0];
  if (!last) return null;
  const id = finishCheckinId(userId, last.bookId, last.finishedAt);
  const [from, to] = [dayOf(last.startedAt), dayOf(last.finishedAt)];
  const [logs, sameDay, week] = await Promise.all([
    db.select().from(checkin).where(and(eq(checkin.userId, userId), inArray(checkin.bookId, ids))),
    db.select({ id: checkin.id }).from(checkin).where(and(eq(checkin.userId, userId), eq(checkin.day, to), ne(checkin.id, id))),
    getWeek(db, userId),
  ]);
  const during = logs.filter((l) => l.day >= from && l.day <= to);
  const sum = (key: "minutes" | "pages") => during.reduce((n, l) => n + l[key], 0);
  const mark = logs.find((l) => l.id === id);
  // No ranking do mês, o mesmo livro conta uma vez.
  const again = ended.slice(1).some((r) => dayOf(r.finishedAt).slice(0, 7) === to.slice(0, 7));
  return {
    day: to,
    days: new Set(during.map((l) => l.day)).size,
    minutes: sum("minutes"),
    pages: sum("pages"),
    streak: week.streak,
    points: (again ? 0 : POINTS.book) + (mark && !sameDay.length ? POINTS.day : 0),
    badges: (mark?.won ?? []).flatMap(wonByKey),
  };
}
