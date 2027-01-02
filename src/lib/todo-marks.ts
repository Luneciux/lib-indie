import { and, eq, isNotNull } from "drizzle-orm";
import type { Db } from "@/db";
import { bibleRead, book, checkin, reading, review, yearMark } from "@/db/schema";
import { badgesOf, HEAVY, LIGHT, POINTS, type ReadingStats } from "./badges";
import { pagesKey, storedPages } from "./book-pages";
import { addDays, dayOf, formatDay, hourOf, today } from "./dates";
import { clean, UserError } from "./library";
import { bibleBook } from "./bible";
import { showsBible } from "./taste";
import { titleKey } from "./title";
import { canMark, FAITH, nextDay, nextKey, openYear, todoBadges, TODOS, type TodoCounts } from "./todo-badges";

// Todas as badges de uma pessoa, desde sempre. Quem chama confere se quem pede pode ver a pessoa.

export const MAX_NOTE = 200;

/** O que o app percebe sozinho das coisas para fazer. */
async function countsOf(db: Db, userId: string): Promise<TodoCounts> {
  const work = { title: book.title, author: book.author, isbn: book.isbn, genre: book.genre, ownerId: book.ownerId };
  const [logs, readings, reviews, chapters] = await Promise.all([
    db.select({ day: checkin.day, at: checkin.createdAt }).from(checkin).where(eq(checkin.userId, userId)),
    db.select({ ...work, startedAt: reading.startedAt, finishedAt: reading.finishedAt, counts: reading.counts }).from(reading).innerJoin(book, eq(book.id, reading.bookId)).where(and(eq(reading.userId, userId), isNotNull(reading.finishedAt))),
    db.select({ ...work, at: review.createdAt }).from(review).innerJoin(book, eq(book.id, review.bookId)).where(eq(review.userId, userId)),
    // Relido em outro dia, o capítulo conta uma vez só.
    db.selectDistinct({ book: bibleRead.book, chapter: bibleRead.chapter }).from(bibleRead).where(eq(bibleRead.userId, userId)),
  ]);
  const ended = readings.map((r) => ({ ...r, key: titleKey(r.title), day: dayOf(r.finishedAt!), at: r.finishedAt!.getTime() }));
  // Só vale terminar de verdade: a estante antiga marcada como lida e o que está fora das métricas ficam como o que a pessoa já conhecia.
  const done = ended.filter((r) => r.counts && r.finishedAt! > r.startedAt);
  const known = [...ended, ...reviews.map((r) => ({ ...r, key: titleKey(r.title), at: r.at.getTime() }))];
  const pages = await storedPages(db, done);
  const countOf = (all: { key: string }[]) => new Set(all.map((b) => b.key)).size;
  /** Livros com algo que nenhum outro livro lido até ali tinha. */
  const firsts = (of: (b: { author: string; genre: string }) => string) => countOf(done.filter((r) => of(r) && !known.some((k) => k.key !== r.key && k.at < r.at && of(k) === of(r))));
  const sized = (fits: (n: number) => boolean) => countOf(done.filter((r) => fits(pages.get(pagesKey(r))?.count ?? 0)));
  const days = [...new Set(logs.map((l) => l.day))];
  const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
  const months = Map.groupBy(new Set(days.map((d) => d.slice(0, 7))), (m) => m.slice(0, 4));
  return {
    january: countOf(done.filter((r) => r.day.slice(5, 7) === "01")),
    thick: sized((n) => n >= HEAVY),
    thin: sized((n) => n > 0 && n <= LIGHT),
    newAuthor: firsts((b) => titleKey(b.author)),
    newGenre: firsts((b) => b.genre),
    oneWord: countOf(done.filter((r) => /^[\p{L}\p{N}'’-]+$/u.test(r.title.trim()))),
    again: countOf(done.filter((r) => ended.some((e) => e.key === r.key && e.at < r.at))),
    borrowed: countOf(done.filter((r) => r.ownerId !== userId)),
    fullYears: [...months.values()].filter((all) => all.length === 12).length,
    sundays: days.filter((d) => weekday(d) === 0).length,
    // Anotado depois, o check-in de ontem não diz a que horas a pessoa leu.
    dawn: logs.filter((l) => dayOf(l.at) === l.day && hourOf(l.at) >= 2 && hourOf(l.at) < 5).length,
    friday13: days.filter((d) => d.endsWith("-13") && weekday(d) === 5).length,
    bibleBooks: [...Map.groupBy(chapters, (c) => c.book)].filter(([id, all]) => all.length === bibleBook(id)?.chapters).length,
    bibleChapters: chapters.length,
  };
}

const marksOf = (db: Db, userId: string) =>
  db.select({ key: yearMark.badge, year: yearMark.year, day: yearMark.day, note: yearMark.note }).from(yearMark).where(eq(yearMark.userId, userId));

/** As coisas para fazer. As lembranças só vão para a própria pessoa. */
export async function getTodos(db: Db, userId: string, { mine = false } = {}) {
  const [counts, marks] = await Promise.all([countsOf(db, userId), marksOf(db, userId)]);
  return todoBadges(counts, mine ? marks : marks.map((m) => ({ ...m, note: "" })), today());
}

export type BadgeOptions = { mine?: boolean; family?: boolean };

/** Tudo o que é badge, com o XP que elas somam aos números. As de fé só existem para quem usa a leitura bíblica. As de empréstimo só vão para a família: para os outros, nem o XP delas aparece. */
export async function addBadges(db: Db, userId: string, stats: ReadingStats, { mine = false, family = true }: BadgeOptions = {}) {
  const [all, bible] = await Promise.all([getTodos(db, userId, { mine }), showsBible(db, userId)]);
  const todos = all.filter((t) => bible || t.group !== FAITH);
  const growing = badgesOf(stats).filter((b) => family || !b.loans);
  const badges = [...growing, ...todos];
  const won = badges.reduce((n, b) => n + b.level, 0);
  return { growing, todos, badges, won, xp: stats.points + won * POINTS.badge };
}

/** Marca mais uma vez, com uma lembrança. Devolve o XP que veio se a badge subiu de nível. */
export async function markTodo(db: Db, userId: string, badge: string, note: string) {
  const todo = TODOS.find((t) => t.id === badge);
  if (!todo || !canMark(todo)) throw new UserError("Essa badge o app marca sozinho.");
  const day = today();
  const marks = await marksOf(db, userId);
  const year = openYear(todo, marks, day);
  if (year === null) throw new UserError(todo.on ? `Essa é para ${formatDay(nextDay(todo.on, addDays(day, 1)))}. Volte no dia ou depois.` : "Essa você já fez neste ano.");
  const key = nextKey(badge, marks.filter((m) => m.year === year).map((m) => m.key));
  await db.insert(yearMark).values({ userId, year, badge: key, day, note: clean(note, MAX_NOTE) }).onConflictDoNothing();
  const now = (await getTodos(db, userId)).find((t) => t.id === badge)!;
  return now.tiers.includes(now.now) ? POINTS.badge : 0;
}

const theMark = (userId: string, key: string, year: number) => and(eq(yearMark.userId, userId), eq(yearMark.year, year), eq(yearMark.badge, key));

export async function saveTodoNote(db: Db, userId: string, key: string, note: string, year: number) {
  await db.update(yearMark).set({ note: clean(note, MAX_NOTE) }).where(theMark(userId, key, year));
}

export async function unmarkTodo(db: Db, userId: string, key: string, year: number) {
  await db.delete(yearMark).where(theMark(userId, key, year));
}
