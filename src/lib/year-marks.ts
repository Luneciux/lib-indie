import { and, count, eq, gte, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { book, challengeMember, checkin, essay, loan, reading, review, wish, yearMark } from "@/db/schema";
import { badgesOf, HEAVY, LIGHT, streaks } from "./badges";
import { pagesKey, storedPages } from "./book-pages";
import { getStats } from "./checkins";
import { dayOf, formatShortDay, hourOf, today } from "./dates";
import { clean, UserError } from "./library";
import { ESSAY_MIN } from "./rules";
import { titleKey } from "./title";
import { canMark, feastDay, FIRST_YEAR, joinYears, nextKey, YEAR_GOALS, yearBadges, yearOn, type YearCounts } from "./year-badges";

// As badges do ano de uma pessoa. Quem chama confere se quem pede pode ver a pessoa.

export const MAX_NOTE = 200;

/** O que o app percebe sozinho no ano. */
async function countsOf(db: Db, userId: string, year: number): Promise<YearCounts> {
  const [from, to] = [`${year}-01-01`, `${year}-12-31`];
  const within = (column: PgColumn) => sql`(${column} at time zone 'America/Sao_Paulo')::date between ${from} and ${to}`;
  const work = { title: book.title, author: book.author, isbn: book.isbn, genre: book.genre, ownerId: book.ownerId };
  const [logs, readings, reviews, essays, [added], [wished], [lent], [joined]] = await Promise.all([
    db.select({ day: checkin.day, at: checkin.createdAt }).from(checkin).where(and(eq(checkin.userId, userId), gte(checkin.day, from), lte(checkin.day, to))),
    db.select({ ...work, startedAt: reading.startedAt, finishedAt: reading.finishedAt }).from(reading).innerJoin(book, eq(book.id, reading.bookId)).where(and(eq(reading.userId, userId), isNotNull(reading.finishedAt))),
    db.select({ ...work, at: review.createdAt }).from(review).innerJoin(book, eq(book.id, review.bookId)).where(eq(review.userId, userId)),
    db.select({ title: book.title }).from(essay).innerJoin(book, eq(book.id, essay.bookId)).where(and(eq(essay.userId, userId), sql`char_length(${essay.body}) >= ${ESSAY_MIN}`, within(essay.createdAt))),
    db.select({ n: count() }).from(book).where(and(eq(book.ownerId, userId), isNull(book.removedAt), within(book.createdAt))),
    db.select({ n: count() }).from(wish).where(and(eq(wish.userId, userId), within(wish.createdAt))),
    db.select({ n: count() }).from(loan).innerJoin(book, eq(book.id, loan.bookId)).where(and(eq(book.ownerId, userId), or(isNull(loan.borrowerId), ne(loan.borrowerId, userId)), within(loan.lentAt))),
    db.select({ n: count() }).from(challengeMember).where(and(eq(challengeMember.userId, userId), isNotNull(challengeMember.joinedAt), within(challengeMember.joinedAt))),
  ]);
  const ended = readings.map((r) => ({ ...r, key: titleKey(r.title), day: dayOf(r.finishedAt!), at: r.finishedAt!.getTime(), real: r.finishedAt! > r.startedAt }));
  // Só vale terminar de verdade: a estante antiga marcada como lida fica como o que a pessoa já conhecia.
  const done = ended.filter((r) => r.real && r.day >= from && r.day <= to).sort((a, b) => a.at - b.at);
  const known = [...ended, ...reviews.map((r) => ({ ...r, key: titleKey(r.title), at: r.at.getTime() }))];
  const pages = await storedPages(db, done);
  const countOf = (all: { title: string }[]) => new Set(all.map((b) => titleKey(b.title))).size;
  /** Livros do ano com algo que nenhum outro livro lido até ali tinha. */
  const firsts = (of: (b: { author: string; genre: string }) => string) => countOf(done.filter((r) => of(r) && !known.some((k) => k.key !== r.key && k.at < r.at && of(k) === of(r))));
  const sized = (fits: (n: number) => boolean) => countOf(done.filter((r) => fits(pages.get(pagesKey(r))?.count ?? 0)));
  const days = [...new Set(logs.map((l) => l.day))];
  return {
    added: added!.n,
    wished: wished!.n,
    january: countOf(done.filter((r) => r.day.slice(5, 7) === "01")),
    finished: countOf(done),
    thick: sized((n) => n >= HEAVY),
    thin: sized((n) => n > 0 && n <= LIGHT),
    newAuthor: firsts((b) => titleKey(b.author)),
    newGenre: firsts((b) => b.genre),
    oneWord: countOf(done.filter((r) => /^[\p{L}\p{N}'’-]+$/u.test(r.title.trim()))),
    again: countOf(done.filter((r) => ended.some((e) => e.key === r.key && e.at < r.at))),
    lent: lent!.n,
    borrowed: countOf(done.filter((r) => r.ownerId !== userId)),
    joined: joined!.n,
    streak: streaks(days, to).best,
    days: days.length,
    months: new Set(days.map((d) => d.slice(0, 7))).size,
    sundays: days.filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 0).length,
    essays: countOf(essays),
    // Anotado depois, o check-in de ontem não diz a que horas a pessoa leu.
    dawn: logs.filter((l) => dayOf(l.at) === l.day && hourOf(l.at) >= 2 && hourOf(l.at) < 5).length,
    friday13: days.filter((d) => d.endsWith("-13") && new Date(`${d}T12:00:00Z`).getUTCDay() === 5).length,
  };
}

/** As badges de um ano. As lembranças só vão para a própria pessoa, e a de empréstimo só para a família. */
export async function getYearBadges(db: Db, userId: string, { year = yearOn(today()), mine = false, family = true }: { year?: number; mine?: boolean; family?: boolean } = {}) {
  const [counts, marks] = await Promise.all([
    countsOf(db, userId, year),
    db.select({ key: yearMark.badge, year: yearMark.year, day: yearMark.day, note: yearMark.note }).from(yearMark).where(and(eq(yearMark.userId, userId), eq(yearMark.year, year))),
  ]);
  const all = yearBadges(year, counts, marks.map((m) => (mine ? m : { ...m, note: "" })));
  const badges = all.filter((b) => family || !b.loans);
  return { year, all, badges, done: badges.filter((b) => b.done).length, started: today() >= `${year}-01-01` };
}
export type YearOfBadges = Awaited<ReturnType<typeof getYearBadges>>;

/** As do ano somadas em todos os anos que já começaram. */
async function getEveryYear(db: Db, userId: string, options: { mine: boolean; family: boolean }) {
  const last = Number(today().slice(0, 4));
  const years = await Promise.all(Array.from({ length: Math.max(0, last - FIRST_YEAR + 1) }, (_, i) => getYearBadges(db, userId, { ...options, year: FIRST_YEAR + i })));
  return joinYears(years.map((y) => y.all)).filter((b) => options.family || !b.loans);
}

/**
 * Tudo o que é badge em um ano: as que crescem, contadas só com o que se leu nele, e as do ano, a partir de FIRST_YEAR.
 * Sem ano, as duas desde sempre.
 */
export async function getBadges(db: Db, userId: string, { year, mine = false, family = true }: { year?: number; mine?: boolean; family?: boolean } = {}) {
  const [stats, goals] = await Promise.all([
    getStats(db, userId, year ? { from: `${year}-01-01`, to: `${year}-12-31` } : undefined),
    !year ? getEveryYear(db, userId, { mine, family }) : year >= FIRST_YEAR ? getYearBadges(db, userId, { year, mine, family }).then((y) => y.badges) : [],
  ]);
  const growing = badgesOf(stats).filter((b) => family || !b.loans);
  return {
    year,
    goals,
    /** Da maior para a menor, e as começadas na frente das que faltam. */
    growing: growing.sort((a, b) => b.level - a.level || Number(b.now > 0) - Number(a.now > 0)),
    won: [...growing, ...goals].reduce((n, b) => n + b.level, 0),
  };
}

/** O ano em que a pessoa está marcando. Um ano que já passou continua aberto, para ninguém perder a badge. */
function openYear(year: number) {
  const current = Number(today().slice(0, 4));
  if (current < FIRST_YEAR) throw new UserError(`As badges do ano começam em 1º de janeiro de ${FIRST_YEAR}.`);
  if (!Number.isInteger(year) || year < FIRST_YEAR || year > current) throw new UserError("Esse ano não está aberto.");
  return year;
}

/** Marca mais uma vez, com uma lembrança. */
export async function markYearBadge(db: Db, userId: string, badge: string, note: string, asked = yearOn(today())) {
  const goal = YEAR_GOALS.find((g) => g.id === badge);
  if (!goal || !canMark(goal)) throw new UserError("Essa badge o app marca sozinho.");
  const [day, year] = [today(), openYear(asked)];
  if (goal.on && day < feastDay(goal.on, year)) throw new UserError(`Essa é para ${formatShortDay(feastDay(goal.on, year))}. Volte no dia ou depois.`);
  const made = await db.select({ key: yearMark.badge }).from(yearMark).where(and(eq(yearMark.userId, userId), eq(yearMark.year, year)));
  const key = nextKey(badge, made.map((m) => m.key));
  if (goal.once && key !== badge) throw new UserError("Essa você já fez neste ano.");
  await db.insert(yearMark).values({ userId, year, badge: key, day, note: clean(note, MAX_NOTE) }).onConflictDoNothing();
}

const theMark = (userId: string, key: string, year: number) => and(eq(yearMark.userId, userId), eq(yearMark.year, year), eq(yearMark.badge, key));

export async function saveYearNote(db: Db, userId: string, key: string, note: string, year: number) {
  await db.update(yearMark).set({ note: clean(note, MAX_NOTE) }).where(theMark(userId, key, openYear(year)));
}

export async function unmarkYearBadge(db: Db, userId: string, key: string, year = yearOn(today())) {
  await db.delete(yearMark).where(theMark(userId, key, openYear(year)));
}
