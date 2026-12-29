import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { reading, readYear, review } from "@/db/schema";
import { getShelf, UserError } from "./library";
import { setRead } from "./reading";
import { booksIn, firstPeriod, monthsOf, periodsOf, YEARS_BACK, type RetroBook } from "./retro";
import { groupWorks } from "./title";

const monthOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
export const thisMonth = () => monthOf(new Date());

/** Cada obra da estante com o que se sabe de quando a li. */
async function getWorks(db: Db, userId: string) {
  const [shelf, readings, reviews, years] = await Promise.all([
    getShelf(db, userId),
    db.select({ bookId: reading.bookId, start: reading.startedAt, at: reading.finishedAt }).from(reading).where(eq(reading.userId, userId)),
    db.select({ bookId: review.bookId, score: review.score, at: review.updatedAt }).from(review).where(eq(review.userId, userId)),
    db.select().from(readYear).where(eq(readYear.userId, userId)),
  ]);
  return groupWorks(shelf).map((copies) => {
    const mine = (r: { bookId: string }) => copies.some((c) => c.id === r.bookId);
    const rated = reviews.find(mine);
    const ended = readings.filter((r) => mine(r) && r.at).map((r) => ({ month: monthOf(r.at!), marked: r.at! <= r.start }));
    // Quem avaliou leu, mas o dia da avaliação também não diz quando.
    const done = ended.length ? ended : rated ? [{ month: monthOf(rated.at), marked: true }] : [];
    const said = years.filter(mine);
    // A capa do Google passa pelo app a partir do livro, então o id tem de ser o do dono da capa.
    const covered = copies.find((c) => c.coverUrl);
    return {
      copies: copies.map((c) => c.id),
      done,
      said,
      reading: readings.some((r) => mine(r) && !r.at),
      book: {
        id: (covered ?? copies[0]!).id,
        title: copies[0]!.title,
        author: copies[0]!.author,
        coverUrl: covered?.coverUrl ?? null,
        genre: copies.find((c) => c.genre)?.genre ?? "",
        score: rated?.score ?? null,
        months: done.length ? monthsOf(done, said) : [],
        hidden: copies.some((c) => c.privacy === "escondido" || c.houseOnly),
      } satisfies RetroBook,
    };
  });
}

/** O que já li, uma vez por obra. */
export const getRetroBooks = async (db: Db, userId: string): Promise<RetroBook[]> =>
  (await getWorks(db, userId)).filter((w) => w.done.length).map((w) => w.book);

/** A estante para dizer o que li no ano. Os que estou lendo sem ter terminado ficam de fora. */
export async function getYearShelf(db: Db, userId: string, year: number) {
  return (await getWorks(db, userId))
    .filter((w) => w.done.length || !w.reading)
    .map(({ book: { id, title, author, coverUrl, months }, done, said }) => {
      const answered = said.some((s) => s.year === year);
      // Marcado de uma vez e sem resposta: a data não prova nada, então começa desligado.
      const unsure = !answered && !said.some((s) => s.wasRead) && done.length > 0 && done.every((d) => d.marked) && months.some((m) => m.startsWith(String(year)));
      return { id, title, author, coverUrl, read: done.length > 0, unsure, inYear: !unsure && months.some((m) => m.startsWith(String(year))) };
    });
}

/** Guarda o que li no ano: os escolhidos sim, e os outros que já li não. Escolher um que não estava lido marca como lido. */
export async function saveYear(db: Db, userId: string, year: number, picked: string[]) {
  const now = Number(thisMonth().slice(0, 4));
  if (!Number.isInteger(year) || year < now - YEARS_BACK || year > now) throw new UserError("Ano inválido.");
  const chosen = new Set(picked);
  const works = await getWorks(db, userId);
  const isIn = (w: (typeof works)[number]) => w.copies.some((id) => chosen.has(id));
  const fresh = works.filter((w) => !w.done.length && !w.reading && isIn(w));
  if (fresh.length) await setRead(db, userId, fresh.map((w) => w.book.id), []);
  const answers = [...works.filter((w) => w.done.length), ...fresh];
  if (!answers.length) return;
  await db.transaction(async (tx) => {
    await tx.delete(readYear).where(and(eq(readYear.userId, userId), eq(readYear.year, year), inArray(readYear.bookId, answers.flatMap((w) => w.copies))));
    await tx.insert(readYear).values(answers.map((w) => ({ userId, bookId: w.book.id, year, wasRead: isIn(w) })));
  });
}

/** O ano em que a retrospectiva abre e três capas dele, as de nota maior primeiro. Os escondidos não contam. */
export async function getRetroCard(db: Db, userId: string) {
  const books = (await getRetroBooks(db, userId)).filter((b) => !b.hidden);
  const year = firstPeriod(periodsOf(books, thisMonth()), thisMonth());
  if (!year || year === "tudo") return null;
  const best = booksIn(books, year).filter((b) => b.coverUrl).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  return { year, books: best.slice(0, 3).map(({ id, title, author, coverUrl }) => ({ id, title, author, coverUrl })) };
}
