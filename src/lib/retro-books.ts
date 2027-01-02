import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { reading, readYear, review } from "@/db/schema";
import { pagesKey, storedPages } from "./book-pages";
import { today } from "./dates";
import { getShelf, UserError } from "./library";
import { setRead } from "./reading";
import { booksIn, firstPeriod, monthsOf, periodsOf, USUAL_PAGES, YEARS_BACK, type RetroBook } from "./retro";
import { formatScore } from "./review-score";
import { groupWorks } from "./title";

const monthOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
export const thisMonth = () => monthOf(new Date());

/** Cada obra da estante com o que se sabe de quando a li. */
async function getWorks(db: Db, userId: string) {
  const [shelf, readings, reviews, years] = await Promise.all([
    getShelf(db, userId),
    db.select({ bookId: reading.bookId, start: reading.startedAt, at: reading.finishedAt, counts: reading.counts }).from(reading).where(eq(reading.userId, userId)),
    db.select({ bookId: review.bookId, score: review.score, at: review.updatedAt }).from(review).where(eq(review.userId, userId)),
    db.select().from(readYear).where(eq(readYear.userId, userId)),
  ]);
  return groupWorks(shelf).map((copies) => {
    const mine = (r: { bookId: string }) => copies.some((c) => c.id === r.bookId);
    const rated = reviews.find(mine);
    const ended = readings.filter((r) => mine(r) && r.at).map((r) => ({ month: monthOf(r.at!), marked: r.at! <= r.start, counts: r.counts }));
    // Quem avaliou leu, mas o dia da avaliação também não diz quando.
    const done = ended.length ? ended : rated ? [{ month: monthOf(rated.at), marked: true, counts: true }] : [];
    const said = years.filter(mine);
    const counted = done.filter((d) => d.counts);
    // A capa do Google passa pelo app a partir do livro, então o id tem de ser o do dono da capa.
    const covered = copies.find((c) => c.coverUrl);
    return {
      copies: copies.map((c) => c.id),
      keys: copies.map(({ title, author, isbn }) => ({ title, author, isbn })),
      done,
      said,
      /** Entra na retrospectiva: conta nas métricas, ou a pessoa disse em que ano leu. */
      counts: counted.length > 0 || said.some((s) => s.wasRead),
      reading: readings.some((r) => mine(r) && !r.at),
      book: {
        id: (covered ?? copies[0]!).id,
        title: copies[0]!.title,
        author: copies[0]!.author,
        coverUrl: covered?.coverUrl ?? null,
        genre: copies.find((c) => c.genre)?.genre ?? "",
        themes: [...new Set(copies.flatMap((c) => c.themes))],
        pages: null,
        score: rated?.score ?? null,
        months: counted.length || said.some((s) => s.wasRead) ? monthsOf(counted, said) : [],
        dated: [...new Set(counted.filter((d) => !d.marked).map((d) => d.month))],
        hidden: copies.some((c) => c.privacy === "escondido" || c.houseOnly),
      } satisfies RetroBook,
    };
  });
}

/** O que já li, uma vez por obra, sem o que ficou fora das métricas. */
export async function getRetroBooks(db: Db, userId: string): Promise<RetroBook[]> {
  const works = (await getWorks(db, userId)).filter((w) => w.done.length && w.counts);
  const known = await storedPages(db, works.flatMap((w) => w.keys));
  return works.map((w) => ({ ...w.book, pages: w.keys.map((k) => known.get(pagesKey(k))?.count).find(Boolean) ?? null }));
}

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

/** Guarda o que li no ano: os escolhidos sim, e os outros que já li não. Escolher um que não estava lido marca como lido: entra na retrospectiva pelo ano, e não nas badges. */
export async function saveYear(db: Db, userId: string, year: number, picked: string[]) {
  const now = Number(thisMonth().slice(0, 4));
  if (!Number.isInteger(year) || year < now - YEARS_BACK || year > now) throw new UserError("Ano inválido.");
  const chosen = new Set(picked);
  const works = await getWorks(db, userId);
  const isIn = (w: (typeof works)[number]) => w.copies.some((id) => chosen.has(id));
  const fresh = works.filter((w) => !w.done.length && !w.reading && isIn(w));
  if (fresh.length) await setRead(db, userId, fresh.map((w) => w.book.id), [], false);
  const answers = [...works.filter((w) => w.done.length), ...fresh];
  if (!answers.length) return;
  await db.transaction(async (tx) => {
    await tx.delete(readYear).where(and(eq(readYear.userId, userId), eq(readYear.year, year), inArray(readYear.bookId, answers.flatMap((w) => w.copies))));
    await tx.insert(readYear).values(answers.map((w) => ({ userId, bookId: w.book.id, year, wasRead: isIn(w) })));
  });
}

export type Pile = { year: string; books: { id: string; title: string; author: string; pages: number }[]; pages: number; /** Algum livro entrou com o tamanho comum. */ guessed: boolean };

/** Um livro para lembrar: de um ano atrás, de um ano que já passou ou um de que gostei muito. Muda a cada dia. */
export function pickMemory(books: RetroBook[], day: string) {
  const [year, month] = [Number(day.slice(0, 4)), day.slice(0, 7)];
  const back = (b: RetroBook) => b.months.filter((m) => m.length === 7 && m.slice(5) === month.slice(5) && Number(m.slice(0, 4)) < year).sort().at(-1);
  const old = (b: RetroBook) => b.months.filter((m) => m && Number(m.slice(0, 4)) < year).sort().at(-1);
  const seed = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  const groups = [books.filter(back), books.filter(old), books.filter((b) => (b.score ?? 0) >= 80)];
  const group = groups.find((g) => g.length);
  if (!group) return null;
  const book = group[seed % group.length]!;
  const [then, past] = [back(book), old(book)];
  const years = then ? year - Number(then.slice(0, 4)) : 0;
  if (years) return { book, top: years === 1 ? "Há um ano" : `Há ${years} anos`, text: "você terminou este" };
  if (past) return { book, top: "Lembra deste?", text: `Você leu em ${past.slice(0, 4)}` };
  return { book, top: "Lembra deste?", text: `Você deu nota ${formatScore(book.score!)}` };
}

const face = ({ id, title, author, coverUrl }: RetroBook) => ({ id, title, author, coverUrl });

/** O que a tela inicial mostra do que já li: o cartão da retrospectiva, a pilha do ano e uma lembrança. Os escondidos não contam. */
export async function getHomeBooks(db: Db, userId: string) {
  const works = (await getWorks(db, userId)).filter((w) => w.done.length && w.counts && !w.book.hidden);
  const books = works.map((w) => w.book);
  const found = firstPeriod(periodsOf(books, thisMonth()), thisMonth());
  const year = found === "tudo" ? null : found;
  const mine = year ? booksIn(books, year) : [];
  const best = mine.filter((b) => b.coverUrl).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const memory = pickMemory(books.filter((b) => b.coverUrl), today());

  const keys = new Map(works.map((w) => [w.book.id, w.keys]));
  const known = await storedPages(db, mine.flatMap((b) => keys.get(b.id)!));
  const sized = mine.map((b) => ({ id: b.id, title: b.title, author: b.author, found: keys.get(b.id)!.map((k) => known.get(pagesKey(k))?.count).find(Boolean) }));
  const pile: Pile | null =
    year && mine.length > 1
      ? {
          year,
          books: sized.map(({ found, ...b }) => ({ ...b, pages: found ?? USUAL_PAGES })),
          pages: sized.reduce((n, b) => n + (b.found ?? USUAL_PAGES), 0),
          guessed: sized.some((b) => !b.found),
        }
      : null;
  return { retro: year ? { year, books: best.slice(0, 3).map(face) } : null, pile, memory: memory && { ...memory, book: face(memory.book) } };
}
