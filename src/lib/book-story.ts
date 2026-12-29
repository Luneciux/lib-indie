import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { book, bookQuiz, checkin, essay, loan, quizResult, reading, readingGoal, readYear, review } from "@/db/schema";
import { badgesOf, bestBadges, wonByKey, type Won } from "./badges";
import { getStats } from "./checkins";
import { planBooksOf } from "./clear-history";
import { dayOf } from "./dates";
import { UNITS } from "./goals";
import { chapterOf, ofWork } from "./quiz";
import { rightOf } from "./quiz-score";
import { getCopies } from "./reading";
import { formatScore } from "./review-score";

/** O que aconteceu entre mim e um livro. Só eu vejo. */
export type StoryItem = { key: string; day: string; at: number; icon: keyof typeof STORY_ICONS; title: string; detail?: string; note?: string; won?: Won[]; href?: string };

export const STORY_ICONS = {
  shelf: "M5 4v16M9.5 4v16M14 5l4.5 15",
  start: "M4 5.5C7 4 10 4.5 12 6c2-1.5 5-2 8-.5v13c-3-1.5-6-1-8 .5-2-1.5-5-2-8-.5zM12 6v13",
  read: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  timer: "M12 21a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15M12 9.5v4l2.5 2M9.5 2.8h5",
  done: "M5 12.5l4.5 4.5L19 7.5",
  goal: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  star: "M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z",
  essay: "M5 19l1-4L16 5l3 3L9 18zM14 7l3 3",
  quiz: "M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5h.01",
  plan: "M5 5h14v15H5zM5 9.5h14M9 3v4M15 3v4",
  loan: "M4 9h14l-4-4M20 15H6l4 4",
} as const;

const some = (n: number, one: string, many: string) => (n > 0 ? [`${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`] : []);

export async function getBookStory(db: Db, userId: string, target: { id: string; title: string; author: string }) {
  const ids = (await getCopies(db, userId, target)).map((b) => b.id);
  const [mine, readings, logs, goals, reviews, essays, quizzes, plans, loans, years] = await Promise.all([
    db.select({ id: book.id, at: book.createdAt }).from(book).where(and(inArray(book.id, ids), eq(book.ownerId, userId))).orderBy(asc(book.createdAt)).limit(1),
    db.select().from(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, ids))),
    db.select().from(checkin).where(and(eq(checkin.userId, userId), inArray(checkin.bookId, ids))),
    db.select().from(readingGoal).where(and(eq(readingGoal.userId, userId), inArray(readingGoal.bookId, ids))),
    db.select({ bookId: review.bookId, score: review.score, at: review.updatedAt }).from(review).where(and(eq(review.userId, userId), inArray(review.bookId, ids))),
    db.select({ bookId: essay.bookId, title: essay.title, at: essay.createdAt }).from(essay).where(and(eq(essay.userId, userId), inArray(essay.bookId, ids))),
    db.select({ key: quizResult.key, day: quizResult.day, answers: quizResult.answers, questions: bookQuiz.questions }).from(quizResult).innerJoin(bookQuiz, eq(bookQuiz.key, quizResult.key)).where(and(eq(quizResult.userId, userId), ofWork(target))),
    planBooksOf(db, userId, target, ids),
    db.select({ id: loan.id, lentAt: loan.lentAt, returnedAt: loan.returnedAt }).from(loan).where(and(eq(loan.borrowerId, userId), inArray(loan.bookId, ids))),
    db.selectDistinct({ year: readYear.year, wasRead: readYear.wasRead }).from(readYear).where(and(eq(readYear.userId, userId), inArray(readYear.bookId, ids))).orderBy(asc(readYear.year)),
  ]);

  const at = (date: Date) => ({ day: dayOf(date), at: date.getTime() });
  // Sem hora guardada, fica no fim do dia.
  const onDay = (day: string) => ({ day, at: Date.parse(`${day}T23:59:00-03:00`) });
  const items: StoryItem[] = [
    ...mine.map((b): StoryItem => ({ key: "estante", ...at(b.at), icon: "shelf", title: "Entrou na sua estante" })),
    ...readings.flatMap((r): StoryItem[] =>
      r.finishedAt && r.finishedAt.getTime() === r.startedAt.getTime()
        ? [{ key: r.id, ...at(r.finishedAt), icon: "done", title: "Você marcou como lido" }]
        : [
            { key: `${r.id} a`, ...at(r.startedAt), icon: "start", title: "Você começou a ler" },
            ...(r.finishedAt ? [{ key: `${r.id} b`, ...at(r.finishedAt), icon: "done" as const, title: "Você terminou de ler" }] : []),
          ],
    ),
    ...logs.map((c): StoryItem => ({
      key: c.id,
      // O check-in de ontem anotado hoje fica em ontem.
      ...(dayOf(c.createdAt) === c.day ? at(c.createdAt) : onDay(c.day)),
      icon: c.blocks > 0 ? "timer" : "read",
      title: c.blocks > 0 ? "Você leu com o cronômetro" : "Você leu",
      detail: [
        ...some(c.minutes, "minuto", "minutos"),
        ...some(c.pages, "página", "páginas"),
        ...some(c.chapters, "capítulo", "capítulos"),
        ...some(c.blocks, "bloco de foco", "blocos de foco"),
        ...(c.goalMet ? ["meta do dia batida"] : []),
      ].join(", "),
      note: c.note,
      won: c.won.flatMap(wonByKey),
    })),
    ...goals.map((g): StoryItem => {
      const unit = UNITS.find((u) => u.id === g.unit)!;
      return { key: `meta ${g.bookId}`, ...at(g.createdAt), icon: "goal", title: "Você criou uma meta", detail: `${g.perDay} ${g.perDay === 1 ? unit.one : unit.many} por dia`, href: `/leitura/meta/${g.bookId}` };
    }),
    ...reviews.map((r): StoryItem => ({ key: `nota ${r.bookId}`, ...at(r.at), icon: "star", title: `Você deu nota ${formatScore(r.score)}`, href: `/livro/${r.bookId}/avaliar` })),
    ...essays.map((e): StoryItem => ({ key: `resenha ${e.bookId}`, ...at(e.at), icon: "essay", title: "Você publicou uma resenha", detail: e.title, href: `/livro/${e.bookId}/resenhas/${encodeURIComponent(userId)}` })),
    ...quizzes.map((q): StoryItem => ({
      key: `quiz ${q.key}`,
      ...onDay(q.day),
      icon: "quiz",
      title: chapterOf(q.key) ? `Você fez o quiz do capítulo ${chapterOf(q.key)}` : "Você respondeu ao quiz do livro",
      detail: `${rightOf(q.questions, q.answers)} de ${q.questions.filter((x) => !x.voided).length} certas`,
      href: `/leitura/quiz/${target.id}${chapterOf(q.key) ? `?capitulo=${chapterOf(q.key)}` : ""}`,
    })),
    ...plans.flatMap((p): StoryItem[] => {
      const day = p.doneOn ?? p.pageOn;
      return day ? [{ key: `plano ${p.id}`, ...onDay(day), icon: "plan", title: p.doneOn ? `Completo no plano ${p.plan}` : `Na página ${p.page} do plano ${p.plan}`, href: `/planos/${p.planId}` }] : [];
    }),
    ...loans.flatMap((l): StoryItem[] => [
      { key: `${l.id} a`, ...at(l.lentAt), icon: "loan", title: "Você pegou emprestado" },
      ...(l.returnedAt ? [{ key: `${l.id} b`, ...at(l.returnedAt), icon: "loan" as const, title: "Você devolveu" }] : []),
    ]),
  ].sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at);

  const sum = (key: "minutes" | "pages" | "chapters") => logs.reduce((n, c) => n + c[key], 0);
  const readIn = years.filter((y) => y.wasRead).map((y) => y.year);
  const planned = plans.filter((p) => p.page > 0 || p.doneOn).length;
  const clearable = readings.length + logs.length + goals.length + reviews.length + essays.length + quizzes.length + years.length + planned > 0;
  let lost: { points: number; badges: Won[] } = { points: 0, badges: [] };
  if (clearable) {
    // Como a conta fica sem este livro.
    const [now, then] = await Promise.all([getStats(db, userId), getStats(db, userId, ids)]);
    const kept = new Set(bestBadges(badgesOf(then)).map((b) => b.key));
    lost = { points: now.points - then.points, badges: bestBadges(badgesOf(now)).filter((b) => !kept.has(b.key)) };
  }
  return {
    items,
    totals: [
      ...(readIn.length ? [`Lido em ${readIn.join(" e ")}`] : []),
      ...some(new Set(logs.map((c) => c.day)).size, "dia de leitura", "dias de leitura"),
      ...some(sum("minutes"), "minuto", "minutos"),
      ...some(sum("pages"), "página", "páginas"),
      ...some(sum("chapters"), "capítulo", "capítulos"),
    ],
    clear: clearable
      ? {
          list: [
            ...some(readings.length, "leitura marcada", "leituras marcadas"),
            ...some(logs.length, "check-in", "check-ins"),
            ...some(goals.length, "meta", "metas"),
            ...some(quizzes.length, "quiz respondido", "quizzes respondidos"),
            ...(years.length ? ["o que você disse sobre o ano em que leu"] : []),
            ...some(planned, "progresso em plano", "progressos em planos"),
          ],
          review: reviews.length > 0,
          essay: essays.length > 0,
          ...lost,
        }
      : null,
  };
}
export type BookStory = Awaited<ReturnType<typeof getBookStory>>;
