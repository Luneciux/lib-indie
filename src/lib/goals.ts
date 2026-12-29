import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { book, checkin, reading, readingGoal } from "@/db/schema";
import { today } from "./dates";
import { clean, getBook, householdIds, isUuid, UserError, visibleTo } from "./library";
import { startReading } from "./reading";

// A meta de um livro: um capítulo por dia, vinte páginas, meia hora.
// O que já foi lido sai dos check-ins, então apagar um check-in também desfaz o progresso.

export const UNITS = [
  { id: "capitulos", label: "Capítulos", one: "capítulo", many: "capítulos", start: 1, max: 50 },
  { id: "minutos", label: "Minutos", one: "minuto", many: "minutos", start: 20, max: 600 },
  { id: "paginas", label: "Páginas", one: "página", many: "páginas", start: 10, max: 1000 },
] as const;
export type Unit = (typeof UNITS)[number]["id"];
const MAX_CHAPTERS = 300;

export type GoalInput = { unit: string; perDay: number; chapters: number; /** Um nome por linha. */ names: string; /** Capítulos que a pessoa já leu. */ done: number };

const sinceGoal = (userId: string) => sql<number>`coalesce((select sum(c.chapters) from ${checkin} c where c.user_id = ${userId} and c.book_id = ${readingGoal.bookId} and c.created_at >= ${readingGoal.createdAt}), 0)`.mapWith(Number);
const onDay = (userId: string, day: string) =>
  sql<number>`coalesce((select sum(case ${readingGoal.unit} when 'capitulos' then c.chapters when 'paginas' then c.pages else c.minutes end) from ${checkin} c where c.user_id = ${userId} and c.book_id = ${readingGoal.bookId} and c.day = ${day}), 0)`.mapWith(Number);

/** Quanto a pessoa leu do livro nesse dia, na unidade da meta. */
export async function goalToday(db: Db, userId: string, bookId: string, day: string) {
  const [found] = await db
    .select({ perDay: readingGoal.perDay, today: onDay(userId, day) })
    .from(readingGoal)
    .where(and(eq(readingGoal.userId, userId), eq(readingGoal.bookId, bookId)));
  return found ?? null;
}

const query = async (db: Db, userId: string) =>
  db
    .select({
      goal: readingGoal,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      since: sinceGoal(userId),
      today: onDay(userId, today()),
      open: sql<boolean>`${reading.id} is not null`,
    })
    .from(readingGoal)
    .innerJoin(book, eq(book.id, readingGoal.bookId))
    .leftJoin(reading, and(eq(reading.bookId, readingGoal.bookId), eq(reading.userId, userId), isNull(reading.finishedAt)))
    .where(and(eq(readingGoal.userId, userId), visibleTo(userId, await householdIds(db, userId))))
    .orderBy(asc(readingGoal.createdAt));

/** As metas dos livros que estou lendo. Terminou o livro, a meta sai da lista. */
export async function getGoals(db: Db, userId: string) {
  return (await allGoals(db, userId)).filter((g) => g.open);
}
export type Goal = Awaited<ReturnType<typeof allGoals>>[number];

async function allGoals(db: Db, userId: string) {
  return (await query(db, userId)).map(({ goal, since, ...rest }) => ({
    ...rest,
    bookId: goal.bookId,
    unit: goal.unit,
    perDay: goal.perDay,
    chapters: goal.chapters,
    names: goal.names,
    done: Math.max(0, goal.chapters ? Math.min(goal.chapters, goal.before + since) : goal.before + since),
  }));
}

export const getGoal = async (db: Db, userId: string, bookId: string) => (await allGoals(db, userId)).find((g) => g.bookId === bookId) ?? null;

/** Cria ou muda a meta. O livro passa para Estou lendo. */
export async function saveGoal(db: Db, userId: string, bookId: string, input: GoalInput) {
  if (!(await getBook(db, userId, bookId))) throw new UserError("Livro não encontrado.");
  const unit = UNITS.find((u) => u.id === input.unit);
  if (!unit) throw new UserError("Escolha se a meta é em capítulos, minutos ou páginas.");
  const { perDay } = input;
  if (!Number.isInteger(perDay) || perDay < 1 || perDay > unit.max) throw new UserError(`A meta vai de 1 a ${unit.max} ${unit.many} por dia.`);
  const names = input.names.split("\n").map((n) => clean(n, 120)).filter(Boolean);
  const chapters = names.length || input.chapters;
  if (!Number.isInteger(chapters) || chapters < 0 || chapters > MAX_CHAPTERS) throw new UserError(`O livro pode ter até ${MAX_CHAPTERS} capítulos.`);
  if (unit.id === "capitulos" && !chapters) throw new UserError("Diga quantos capítulos o livro tem.");
  if (!Number.isInteger(input.done) || input.done < 0 || input.done > chapters) throw new UserError("Os capítulos já lidos não podem passar do total.");
  const [old] = await db
    .select({ since: sinceGoal(userId) })
    .from(readingGoal)
    .where(and(eq(readingGoal.userId, userId), eq(readingGoal.bookId, bookId)));
  const values = { unit: unit.id, perDay, chapters, names, before: input.done - (old?.since ?? 0) };
  await db.insert(readingGoal).values({ userId, bookId, ...values }).onConflictDoUpdate({ target: [readingGoal.userId, readingGoal.bookId], set: values });
  if (!old) await startReading(db, userId, bookId);
}

export async function removeGoal(db: Db, userId: string, bookId: string) {
  if (!isUuid(bookId)) return;
  await db.delete(readingGoal).where(and(eq(readingGoal.userId, userId), eq(readingGoal.bookId, bookId)));
}

/** "1 de 2 capítulos hoje" */
export function goalText(goal: Pick<Goal, "unit" | "perDay" | "today">) {
  const unit = UNITS.find((u) => u.id === goal.unit)!;
  return goal.today >= goal.perDay ? `Meta de hoje batida, ${goal.today} ${goal.today === 1 ? unit.one : unit.many}` : `${goal.today} de ${goal.perDay} ${goal.perDay === 1 ? unit.one : unit.many} hoje`;
}
