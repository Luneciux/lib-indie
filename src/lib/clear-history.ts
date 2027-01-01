import { and, eq, gt, inArray, isNotNull, ne, notInArray, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { bibleRead, bibleStop, book, bookQuiz, checkin, essay, pageTiming, quizResult, reading, readingGoal, readYear, review, reviewAudio, roadmap, roadmapBook, roadmapDay } from "@/db/schema";
import { badgesOf, bestBadges, wonByKey, type Won } from "./badges";
import { chapterNames } from "./bible";
import { dayCheckinId, getStats } from "./checkins";
import { dayOf, today } from "./dates";
import { UNITS } from "./goals";
import { getBook, UserError } from "./library";
import { pageTime } from "./page-clock";
import { chapterOf, quizKey } from "./quiz";
import { rightOf } from "./quiz-score";
import { getCopies } from "./reading";
import { formatScore } from "./review-score";
import { sameWork } from "./title";

// Apagar o que a pessoa fez lendo, item por item. Não tem volta.
// Só sai o que é dela. Os livros, as listas, a família, a fila e os empréstimos ficam.

/** Um check-in guarda as badges que vieram com ele. As que não valem mais saem de lá. */
async function dropLostBadges(db: Db, userId: string) {
  const level = new Map(badgesOf(await getStats(db, userId)).map((b) => [b.id, b.level]));
  const rows = await db.select({ id: checkin.id, won: checkin.won }).from(checkin).where(and(eq(checkin.userId, userId), ne(checkin.won, sql`'{}'::text[]`)));
  for (const { id, won } of rows) {
    const kept = won.filter((key) => Number(key.split(":")[1]) <= (level.get(key.split(":")[0]!) ?? 0));
    if (kept.length < won.length) await db.update(checkin).set({ won: kept }).where(eq(checkin.id, id));
  }
}

// ---- O que dá para apagar ----

export const CLEAR_PARTS = [
  { id: "ritmo", label: "Check-ins, cronômetro, metas e quizzes", about: "Os pontos e as badges que vieram deles saem junto." },
  { id: "biblia", label: "Capítulos da Bíblia", about: "O que você marcou como já lido antes de usar o app não entra aqui." },
  { id: "leituras", label: "Leituras que comecei ou terminei", about: "O livro continua na estante. Ele só sai de Estou lendo ou de Já li." },
  { id: "lidos", label: "Marcas de Já li", about: "O livro continua na estante. Ele só deixa de aparecer como lido." },
  { id: "avaliacoes", label: "Avaliações e áudios", about: "O livro continua na estante, sem a sua nota." },
  { id: "resenhas", label: "Resenhas", about: "O texto some para todos. O livro continua na estante." },
] as const;
export type ClearPart = (typeof CLEAR_PARTS)[number]["id"];

/** id é o tipo e a chave, como "checkin <uuid>". */
export type ClearItem = { id: string; part: ClearPart; day: string | null; title: string; book?: string; detail?: string; won?: string[] };

const plural = (n: number, one: string, many: string) => (n > 0 ? [`${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`] : []);

/** O que já fiz, do mais novo para o mais antigo. Com `onlyToday`, só o de hoje. Com `bookId`, só o que é daquele livro. */
export async function getClearable(db: Db, userId: string, { onlyToday = false, bookId }: { onlyToday?: boolean; bookId?: string } = {}): Promise<ClearItem[]> {
  const target = bookId ? await getBook(db, userId, bookId) : null;
  if (bookId && !target) throw new UserError("Livro não encontrado.");
  const ids = target ? (await getCopies(db, userId, target)).map((b) => b.id) : null;
  const of = (column: typeof checkin.bookId | typeof reading.bookId | typeof readingGoal.bookId | typeof readYear.bookId | typeof review.bookId | typeof essay.bookId | typeof pageTiming.bookId) => (ids ? inArray(column, ids) : undefined);
  const name = { title: book.title, author: book.author };
  const [logs, goals, quizzes, bible, readings, years, reviews, essays, plans, timings] = await Promise.all([
    db.select({ row: checkin, book: name }).from(checkin).leftJoin(book, eq(book.id, checkin.bookId)).where(and(eq(checkin.userId, userId), of(checkin.bookId))),
    db.select({ row: readingGoal, book: name }).from(readingGoal).innerJoin(book, eq(book.id, readingGoal.bookId)).where(and(eq(readingGoal.userId, userId), of(readingGoal.bookId))),
    db.select({ key: quizResult.key, day: quizResult.day, answers: quizResult.answers, questions: bookQuiz.questions }).from(quizResult).innerJoin(bookQuiz, eq(bookQuiz.key, quizResult.key)).where(eq(quizResult.userId, userId)),
    ids ? [] : db.select({ book: bibleRead.book, chapter: bibleRead.chapter, day: bibleRead.day }).from(bibleRead).where(and(eq(bibleRead.userId, userId), isNotNull(bibleRead.day))),
    db.select({ row: reading, book: name }).from(reading).innerJoin(book, eq(book.id, reading.bookId)).where(and(eq(reading.userId, userId), of(reading.bookId))),
    // A resposta sobre o ano não guarda quando foi dada.
    onlyToday ? [] : db.select({ row: readYear, book: name }).from(readYear).innerJoin(book, eq(book.id, readYear.bookId)).where(and(eq(readYear.userId, userId), of(readYear.bookId))),
    db.select({ row: review, book: name }).from(review).innerJoin(book, eq(book.id, review.bookId)).where(and(eq(review.userId, userId), of(review.bookId))),
    db.select({ row: essay, book: name }).from(essay).innerJoin(book, eq(book.id, essay.bookId)).where(and(eq(essay.userId, userId), of(essay.bookId))),
    db
      .select({ row: roadmapBook, plan: roadmap.name })
      .from(roadmapBook)
      .innerJoin(roadmap, eq(roadmap.id, roadmapBook.roadmapId))
      .where(and(eq(roadmap.userId, userId), or(gt(roadmapBook.page, 0), isNotNull(roadmapBook.doneOn), isNotNull(roadmapBook.pageOn)))),
    db.select({ row: pageTiming, book: name }).from(pageTiming).leftJoin(book, eq(book.id, pageTiming.bookId)).where(and(eq(pageTiming.userId, userId), of(pageTiming.bookId))),
  ]);
  const now = today();
  // O dia da Bíblia tem um check-in próprio, que sai com os capítulos.
  const bibleDays = [...new Set([...bible.map((b) => b.day!), ...logs.filter((l) => l.row.id === dayCheckinId(userId, l.row.day, "biblia")).map((l) => l.row.day)])];
  const titles = new Map([...readings, ...reviews, ...goals, ...logs].flatMap((r) => (r.book ? [[quizKey(r.book), r.book.title]] : [])));
  const mineQuiz = target ? quizKey(target) : null;

  const items: (ClearItem & { today: boolean })[] = [
    ...logs
      .filter((l) => l.row.id !== dayCheckinId(userId, l.row.day, "biblia"))
      .map(({ row: c, book: b }) => ({
        id: `checkin ${c.id}`,
        part: "ritmo" as const,
        day: c.day,
        today: dayOf(c.createdAt) === now,
        title: c.blocks > 0 ? "Leitura com cronômetro" : "Check-in",
        book: b?.title,
        detail: [...plural(c.minutes, "minuto", "minutos"), ...plural(c.pages, "página", "páginas"), ...plural(c.chapters, "capítulo", "capítulos")].join(", "),
        won: c.won.flatMap(wonByKey).map((w) => w.name),
      })),
    ...timings.map(({ row: t, book: b }) => ({
      id: `ritmo ${t.id}`,
      part: "ritmo" as const,
      day: dayOf(t.createdAt),
      today: dayOf(t.createdAt) === now,
      title: "Tempo por página",
      book: b?.title,
      detail: `${pageTime(t.seconds / t.pages)} por página, em ${t.pages === 1 ? "1 página" : `${t.pages} páginas`}`,
    })),
    ...goals.map(({ row: g, book: b }) => {
      const unit = UNITS.find((u) => u.id === g.unit)!;
      return { id: `meta ${g.bookId}`, part: "ritmo" as const, day: dayOf(g.createdAt), today: dayOf(g.createdAt) === now, title: "Meta", book: b.title, detail: `${g.perDay} ${g.perDay === 1 ? unit.one : unit.many} por dia` };
    }),
    ...quizzes
      .filter((q) => !mineQuiz || q.key === mineQuiz || q.key.startsWith(`${mineQuiz}:`))
      .map((q) => ({
        id: `quiz ${q.key}`,
        part: "ritmo" as const,
        day: q.day,
        today: q.day === now,
        title: chapterOf(q.key) ? `Quiz do capítulo ${chapterOf(q.key)}` : "Quiz do livro",
        book: target?.title ?? titles.get(q.key.split(":").slice(0, 2).join(":")),
        detail: `${rightOf(q.questions, q.answers)} de ${q.questions.filter((x) => !x.voided).length} certas`,
      })),
    ...plans
      .filter(({ row: p }) => !target || (p.bookId && ids!.includes(p.bookId)) || sameWork(p, target))
      .map(({ row: p, plan }) => ({
        id: `plano ${p.id}`,
        part: "ritmo" as const,
        day: p.doneOn ?? p.pageOn,
        today: p.pageOn === now || p.doneOn === now,
        title: p.doneOn ? `Completo no plano ${plan}` : `Página ${p.page} no plano ${plan}`,
        book: p.title,
        detail: onlyToday && p.pageFrom > 0 ? `Volta para a página ${p.pageFrom}` : "Volta para o começo no plano",
      })),
    ...bibleDays.map((day) => {
      const read = bible.filter((b) => b.day === day);
      return { id: `biblia ${day}`, part: "biblia" as const, day, today: day === now, title: chapterNames(read) || "Leitura da Bíblia", detail: plural(read.length, "capítulo", "capítulos").join("") };
    }),
    ...readings.map(({ row: r, book: b }) => {
      const [from, to] = [dayOf(r.startedAt), r.finishedAt && dayOf(r.finishedAt)];
      // Marcada direto como lida, começa e termina no mesmo instante.
      if (r.finishedAt?.getTime() === r.startedAt.getTime()) return { id: `leitura ${r.id}`, part: "lidos" as const, day: to, today: to === now, title: "Marcado como lido", book: b.title };
      const reopen = onlyToday && from !== now;
      return {
        id: `leitura ${r.id}`,
        part: "leituras" as const,
        day: to ?? from,
        today: from === now || to === now,
        title: reopen ? "Terminou de ler" : to ? "Começou e terminou de ler" : "Começou a ler",
        book: b.title,
        detail: reopen ? "Volta para Estou lendo" : undefined,
      };
    }),
    ...years.map(({ row: y, book: b }) => ({ id: `ano ${y.bookId} ${y.year}`, part: "lidos" as const, day: null, today: false, title: y.wasRead ? `Lido em ${y.year}` : `Não lido em ${y.year}`, book: b.title })),
    ...reviews.map(({ row: r, book: b }) => ({ id: `nota ${r.bookId}`, part: "avaliacoes" as const, day: dayOf(r.updatedAt), today: dayOf(r.updatedAt) === now, title: r.score === null ? "Opinião" : `Nota ${formatScore(r.score)}`, book: b.title })),
    ...essays.map(({ row: e, book: b }) => ({ id: `resenha ${e.bookId}`, part: "resenhas" as const, day: dayOf(e.updatedAt), today: dayOf(e.updatedAt) === now, title: e.title, book: b.title })),
  ];
  return items
    .filter((i) => !onlyToday || i.today)
    .sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""))
    .map(({ today: _, ...i }) => i);
}

// ---- Apagar ----

export type ClearInput = { ids: string[]; onlyToday: boolean };

/** Só vale o que a própria lista oferece, então ninguém apaga o que é de outra pessoa. */
async function wipe(tx: Db, userId: string, { ids, onlyToday }: ClearInput) {
  const asked = new Set(ids);
  const picked = (await getClearable(tx, userId, { onlyToday })).filter((i) => asked.has(i.id)).map((i) => i.id);
  const keys = (kind: string) => picked.filter((id) => id.startsWith(`${kind} `)).map((id) => id.slice(kind.length + 1));
  const now = today();
  const days = keys("biblia");
  const logs = [...keys("checkin"), ...days.map((day) => dayCheckinId(userId, day, "biblia"))];
  if (logs.length) await tx.delete(checkin).where(and(eq(checkin.userId, userId), inArray(checkin.id, logs)));
  if (days.length) await tx.delete(bibleStop).where(and(eq(bibleStop.userId, userId), inArray(bibleStop.day, days)));
  if (days.length) await tx.delete(bibleRead).where(and(eq(bibleRead.userId, userId), inArray(bibleRead.day, days)));
  const timings = keys("ritmo");
  if (timings.length) await tx.delete(pageTiming).where(and(eq(pageTiming.userId, userId), inArray(pageTiming.id, timings)));
  const goals = keys("meta");
  if (goals.length) await tx.delete(readingGoal).where(and(eq(readingGoal.userId, userId), inArray(readingGoal.bookId, goals)));
  const quizzes = keys("quiz");
  if (quizzes.length) await tx.delete(quizResult).where(and(eq(quizResult.userId, userId), inArray(quizResult.key, quizzes)));
  const plans = keys("plano");
  if (plans.length) {
    const planned = inArray(roadmapBook.id, plans);
    if (onlyToday) {
      // Volta para a página em que o dia começou.
      await tx.update(roadmapBook).set({ page: sql`${roadmapBook.pageFrom}`, pageOn: null }).where(and(planned, eq(roadmapBook.pageOn, now)));
      await tx.update(roadmapBook).set({ doneOn: null }).where(and(planned, eq(roadmapBook.doneOn, now)));
    } else await tx.update(roadmapBook).set({ page: 0, pageOn: null, pageFrom: 0, doneOn: null }).where(planned);
  }
  // Os dias cumpridos saem com a leitura que os cumpriu: os da Bíblia, dia a dia, e os dos livros quando o plano volta inteiro ao começo.
  const myPlans = tx.select({ id: roadmap.id }).from(roadmap).where(eq(roadmap.userId, userId));
  if (days.length) await tx.delete(roadmapDay).where(and(inArray(roadmapDay.day, days), inArray(roadmapDay.roadmapId, tx.select({ id: roadmap.id }).from(roadmap).where(and(eq(roadmap.userId, userId), sql`cardinality(${roadmap.bible}) > 0`)))));
  if (plans.length) {
    const begun = tx.select({ id: roadmapBook.roadmapId }).from(roadmapBook).where(or(gt(roadmapBook.page, 0), isNotNull(roadmapBook.doneOn)));
    const touched = tx.select({ id: roadmapBook.roadmapId }).from(roadmapBook).where(inArray(roadmapBook.id, plans));
    await tx.delete(roadmapDay).where(and(inArray(roadmapDay.roadmapId, myPlans), inArray(roadmapDay.roadmapId, touched), onlyToday ? eq(roadmapDay.day, now) : notInArray(roadmapDay.roadmapId, begun)));
  }
  const readings = keys("leitura");
  if (readings.length) {
    const mine = and(eq(reading.userId, userId), inArray(reading.id, readings));
    const startedToday = sql`(${reading.startedAt} at time zone 'America/Sao_Paulo')::date = ${now}`;
    await tx.delete(reading).where(onlyToday ? and(mine, startedToday) : mine);
    // Começou antes e terminou hoje: volta a ficar aberta.
    if (onlyToday) await tx.update(reading).set({ finishedAt: null }).where(mine);
  }
  for (const [bookId, year] of keys("ano").map((k) => k.split(" "))) await tx.delete(readYear).where(and(eq(readYear.userId, userId), eq(readYear.bookId, bookId!), eq(readYear.year, Number(year))));
  const reviews = keys("nota");
  if (reviews.length) {
    await tx.delete(reviewAudio).where(and(eq(reviewAudio.userId, userId), inArray(reviewAudio.bookId, reviews)));
    await tx.delete(review).where(and(eq(review.userId, userId), inArray(review.bookId, reviews)));
  }
  const essays = keys("resenha");
  if (essays.length) await tx.delete(essay).where(and(eq(essay.userId, userId), inArray(essay.bookId, essays)));
  return picked.length;
}

export async function clearHistory(db: Db, userId: string, input: ClearInput) {
  const done = await db.transaction((tx) => wipe(tx, userId, input));
  if (!done) throw new UserError("Marque o que você quer apagar.");
  await dropLostBadges(db, userId);
  return done;
}

export type Lost = { points: number; badges: Won[] };

/** O que a pessoa perde se apagar. Apaga, faz a conta e desfaz, tudo na mesma transação. */
export async function previewClear(db: Db, userId: string, input: ClearInput): Promise<Lost> {
  const now = await getStats(db, userId);
  let then = now;
  const undo = new Error("desfazer");
  try {
    await db.transaction(async (tx) => {
      await wipe(tx, userId, input);
      then = await getStats(tx, userId);
      throw undo;
    });
  } catch (error) {
    if (error !== undo) throw error;
  }
  const kept = new Set(bestBadges(badgesOf(then)).map((b) => b.key));
  return { points: Math.max(0, now.points - then.points), badges: bestBadges(badgesOf(now)).filter((b) => !kept.has(b.key)) };
}
