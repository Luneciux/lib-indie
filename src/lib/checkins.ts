import { createHash } from "node:crypto";
import { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, isNull, lte, ne, notInArray, or, sql, type SQLWrapper } from "drizzle-orm";
import type { Db } from "@/db";
import { book, bookQuiz, bookSetItem, challenge, challengeMember, checkin, essay, loan, quizResult, reading, readingGoal, review, user, wish } from "@/db/schema";
import { badgesOf, bestBadges, HEAVY, levelOf, LIGHT, newBadges, POINTS, pointsOf, streaks, wonByKey, type ReadingStats, type Won } from "./badges";
import { isBible } from "./bible";
import { pagesKey, storedPages } from "./book-pages";
import { addDays, dayOf, hourOf, today } from "./dates";
import { clean, getBook, getFriends, getHousehold, getShelf, isUuid, UserError } from "./library";
import { getGoal, goalToday } from "./goals";
import { bestMonthOf, fastReads, habitsOf, mostAlike, titlesOfAll, sameAuthorMost } from "./habits";
import { answeredBy, chapterOf, platinums, quizKey } from "./quiz";
import { perfect, rightOf } from "./quiz-score";
import { rank } from "./ranking";
import { openOnCheckin } from "./reading";
import { cents, cleanRules, countsBibleApart, ESSAY_MIN, RULES, rulesOf, scoreBy, type RuleId } from "./rules";
import { groupWorks, titleKey } from "./title";
import { addBadges, type BadgeOptions } from "./todo-marks";

// Check-ins e disputas de leitura. Só existe ranking dentro de uma disputa.
// Quem é da minha família ou meu amigo vê os meus check-ins. Quem está em uma disputa comigo vê só os números.
// O nome do livro aparece apenas para quem já podia ver que eu leio esse livro.

export type Metric = "pontos" | "dias" | "minutos" | "paginas" | "livros";

const MAX_MINUTES = 720;
const MAX_PAGES = 2000;
const MAX_CHAPTERS = 200;
const MAX_A_DAY = 20;

// ---- Check-in ----

export type CheckinInput = { id: string; bookId: string; minutes: number; pages: number; chapters: number; note: string; yesterday: boolean; blocks: number };

const amount = (value: number, max: number, message: string) => {
  if (!Number.isInteger(value) || value < 0 || value > max) throw new UserError(message);
  return value;
};

/** Salva o check-in e conta como ficou a sequência e quais badges vieram com ele. */
export async function saveCheckin(db: Db, userId: string, input: CheckinInput) {
  if (!isUuid(input.id)) throw new UserError("Não deu para salvar. Recarregue a tela e tente de novo.");
  const minutes = amount(input.minutes, MAX_MINUTES, "Os minutos vão de 0 a 720.");
  const pages = amount(input.pages, MAX_PAGES, "As páginas vão de 0 a 2000.");
  const chapters = amount(input.chapters, MAX_CHAPTERS, "Os capítulos vão de 0 a 200.");
  const blocks = amount(input.blocks, Math.max(1, Math.ceil(minutes / 15)), "Blocos inválidos.");
  const read = input.bookId ? await getBook(db, userId, input.bookId) : null;
  if (input.bookId && !read) throw new UserError("Livro não encontrado.");
  if (read && chapters) await checkChapters(db, userId, read.id, input.id, chapters);
  const day = addDays(today(), input.yesterday ? -1 : 0);
  const [sameDay] = await db.select({ n: count() }).from(checkin).where(and(eq(checkin.userId, userId), eq(checkin.day, day), ne(checkin.id, input.id)));
  if (sameDay!.n >= MAX_A_DAY) throw new UserError("Esse dia já tem check-ins demais.");

  const before = await getProgress(db, userId);
  const goalBefore = input.bookId ? await goalToday(db, userId, input.bookId, day) : null;
  const added = await db
    .insert(checkin)
    .values({ id: input.id, userId, bookId: input.bookId || null, day, minutes, pages, chapters, blocks, note: clean(input.note, 200) })
    .onConflictDoNothing()
    .returning({ id: checkin.id });
  if (added.length && read) await openOnCheckin(db, userId, read);
  const goal = input.bookId ? await goalToday(db, userId, input.bookId, day) : null;
  const met = goal !== null && goal.today >= goal.perDay;
  if (added.length && met) await db.update(checkin).set({ goalMet: true }).where(eq(checkin.id, input.id));
  const now = await getProgress(db, userId);
  const badges = newBadges(before.badges, now.badges);
  if (added.length && badges.length) await db.update(checkin).set({ won: badges.map((b) => b.key) }).where(eq(checkin.id, input.id));
  const level = levelOf(now.xp).level;
  return { streak: now.stats.streak, badges, points: now.xp - before.xp, levelUp: level > levelOf(before.xp).level ? level : undefined, goalMet: met && goalBefore!.today < goal.perDay };
}

/** Não dá para marcar mais capítulos do que o livro ainda tem. */
async function checkChapters(db: Db, userId: string, bookId: string, id: string, chapters: number) {
  const goal = await getGoal(db, userId, bookId);
  if (!goal?.chapters || chapters <= goal.chapters - goal.done) return;
  // O mesmo check-in mandado de novo já está na conta.
  if ((await db.select({ id: checkin.id }).from(checkin).where(eq(checkin.id, id))).length) return;
  const left = goal.chapters - goal.done;
  throw new UserError(left > 0 ? `Neste livro ${left === 1 ? "falta só 1 capítulo" : `faltam só ${left} capítulos`}.` : "Você já marcou todos os capítulos deste livro.");
}

/** O id do check-in que outra parte do app faz: sempre o mesmo para a pessoa, o dia e a origem. */
export function dayCheckinId(userId: string, day: string, source: string) {
  const hex = createHash("sha256").update(`${userId}|${day}|${source}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Marcado na Bíblia do app ou em um plano, ou anotado com a Bíblia da estante. */
export const ofBible = (l: { id: string; userId: string; day: string }, title: string | null | undefined) => Boolean(title && isBible(title)) || l.id === dayCheckinId(l.userId, l.day, "biblia");

/**
 * O check-in que outra parte do app faz sozinha: um por pessoa, dia e origem, com o total daquele dia.
 * Chamar de novo atualiza, e sem capítulos nem páginas ele some.
 */
export async function setDayCheckin(
  db: Db,
  userId: string,
  { source, day, chapters = 0, pages = 0, bookId = null, note = "" }: { source: string; day: string; chapters?: number; pages?: number; bookId?: string | null; note?: string },
) {
  if (!isDay(day) || day > today()) throw new UserError("Dia inválido.");
  const id = dayCheckinId(userId, day, source);
  if (chapters <= 0 && pages <= 0) return deleteCheckin(db, userId, id);
  const values = { chapters: Math.max(0, Math.round(chapters)), pages: Math.min(MAX_PAGES, Math.max(0, Math.round(pages))), bookId, note: clean(note, 200) };
  await db.insert(checkin).values({ id, userId, day, ...values }).onConflictDoUpdate({ target: checkin.id, set: values });
  if (!bookId) return;
  // Estas páginas também contam na meta do livro, e diminuir a página pode desfazer a meta.
  const goal = await goalToday(db, userId, bookId, day);
  await db.update(checkin).set({ goalMet: goal !== null && goal.today >= goal.perDay }).where(eq(checkin.id, id));
}

export async function deleteCheckin(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return;
  await db.delete(checkin).where(and(eq(checkin.id, id), eq(checkin.userId, userId)));
}

// ---- Meus números ----

/** A nota do check-in que o "terminei" faz sozinho. */
export const FINISHED_NOTE = "Terminei o livro";

export const getStats = async (db: Db, userId: string) => (await statsOf(db, [userId])).get(userId)!;

/** Os números com todas as badges e o XP, que soma o que elas dão. */
export async function getProgress(db: Db, userId: string, options?: BadgeOptions) {
  const stats = await getStats(db, userId);
  return { stats, ...(await addBadges(db, userId, stats, options)) };
}

/** Marcar a estante antiga como lida grava começo e fim no mesmo instante, e isso não é ler agora. O que a pessoa deixou fora das métricas também não. */
const reallyRead = sql<boolean>`(${reading.counts} and ${reading.finishedAt} > ${reading.startedAt})`;

/** Um livro que levou tantos dias foi lido devagar. */
const SLOW_DAYS = 60;
const LONG_ESSAY = 1000;
const LONG_NOTE = 100;

/** Uma linha só não é resenha: vale a partir de ESSAY_MIN letras. */
const fullEssay = sql`char_length(${essay.body}) >= ${ESSAY_MIN}`;

const work = { id: book.id, title: book.title, author: book.author, isbn: book.isbn, genre: book.genre };

/** Os títulos de cada série, box ou coleção em que está algum destes livros. */
async function setsWith(db: Db, bookIds: string[]) {
  if (!bookIds.length) return [];
  const found = db.select({ id: bookSetItem.setId }).from(bookSetItem).where(inArray(bookSetItem.bookId, bookIds));
  const rows = await db.select({ setId: bookSetItem.setId, title: book.title }).from(bookSetItem).innerJoin(book, eq(book.id, bookSetItem.bookId)).where(and(inArray(bookSetItem.setId, found), isNull(book.removedAt)));
  return [...Map.groupBy(rows, (r) => r.setId).values()].map((items) => [...new Set(items.map((i) => titleKey(i.title)))]).filter((titles) => titles.length > 1);
}

/** Os números de cada pessoa desde sempre, de onde saem as badges e o nível. */
export async function statsOf(db: Db, ids: string[]): Promise<Map<string, ReadingStats>> {
  const [logs, finished, reviews, answered, essays, joined, lent, returned, shelves, wishes] = await Promise.all([
    db
      .select({ id: checkin.id, note: checkin.note, title: book.title, userId: checkin.userId, day: checkin.day, minutes: checkin.minutes, pages: checkin.pages, chapters: checkin.chapters, blocks: checkin.blocks, goalMet: checkin.goalMet, createdAt: checkin.createdAt })
      .from(checkin)
      .leftJoin(book, eq(book.id, checkin.bookId))
      .where(inArray(checkin.userId, ids)),
    db
      .select({ userId: reading.userId, ...work, startedAt: reading.startedAt, finishedAt: sql<Date>`${reading.finishedAt}`.mapWith(reading.finishedAt), counts: reading.counts, real: reallyRead })
      .from(reading)
      .innerJoin(book, eq(book.id, reading.bookId))
      .where(and(inArray(reading.userId, ids), isNotNull(reading.finishedAt))),
    db.select({ userId: review.userId, ...work, score: review.score }).from(review).innerJoin(book, eq(book.id, review.bookId)).where(and(inArray(review.userId, ids))),
    answeredBy(db, ids),
    db.select({ userId: essay.userId, title: book.title, size: sql<number>`char_length(${essay.body})`.mapWith(Number) }).from(essay).innerJoin(book, eq(book.id, essay.bookId)).where(and(inArray(essay.userId, ids), fullEssay)),
    db
      .select({ userId: challengeMember.userId, challenge })
      .from(challengeMember)
      .innerJoin(challenge, eq(challenge.id, challengeMember.challengeId))
      .where(and(inArray(challengeMember.userId, ids), isNotNull(challengeMember.joinedAt), lte(challenge.startsOn, today()))),
    db.select({ userId: book.ownerId, n: count() }).from(loan).innerJoin(book, eq(book.id, loan.bookId)).where(and(inArray(book.ownerId, ids), or(isNull(loan.borrowerId), ne(loan.borrowerId, book.ownerId)))).groupBy(book.ownerId),
    db
      .select({ userId: loan.borrowerId, n: count() })
      .from(loan)
      .innerJoin(book, eq(book.id, loan.bookId))
      .where(and(inArray(loan.borrowerId, ids), ne(loan.borrowerId, book.ownerId), sql`(${loan.returnedAt} at time zone 'America/Sao_Paulo')::date <= ${loan.dueOn}`))
      .groupBy(loan.borrowerId),
    db.select({ userId: book.ownerId, n: count() }).from(book).where(and(inArray(book.ownerId, ids), isNull(book.removedAt))).groupBy(book.ownerId),
    db.select({ userId: wish.userId, n: count() }).from(wish).where(and(inArray(wish.userId, ids))).groupBy(wish.userId),
  ]);
  const workOf = (r: { userId: string; title: string }) => `${r.userId} ${titleKey(r.title)}`;
  const counted = finished.filter((r) => r.counts);
  const inside = new Set(counted.map(workOf));
  /** As obras que a pessoa deixou fora das métricas em todas as leituras. */
  const outside = new Set(finished.map(workOf).filter((key) => !inside.has(key)));
  // Quem avaliou leu, mesmo sem ter marcado. Avaliar não traz de volta o que ficou fora das métricas.
  const read = [...counted, ...reviews.filter((r) => !outside.has(workOf(r)))];
  const [pages, sets] = await Promise.all([storedPages(db, read), setsWith(db, read.map((b) => b.id))]);
  const over = [...new Map(joined.map((j) => [j.challenge.id, j.challenge])).values()].filter((c) => c.endsOn < today());
  // Vence quem fica em primeiro com mais alguém tendo pontuado.
  const winners = (await withScores(db, over)).flatMap((c) => {
    const placed = rank(c.scores, "pontos").filter((s) => s.points > 0);
    return placed.length > 1 ? placed.filter((s) => s.place === 1).map((s) => s.id) : [];
  });
  /** Os títulos que a pessoa já leu. */
  const titlesOf = (id: string) => new Set(read.filter((r) => r.userId === id).map((r) => titleKey(r.title)));
  const platinum = await platinums(db, answered, titlesOf);
  return new Map(
    ids.map((id) => {
      const mine = <T extends { userId: string }>(rows: T[]) => rows.filter((r) => r.userId === id);
      const rows = mine(logs);
      const sum = (key: "minutes" | "pages" | "chapters" | "blocks") => rows.reduce((total, r) => total + r[key], 0);
      // Anotado depois, o check-in de ontem não diz a que horas a pessoa leu.
      const hours = rows.filter((r) => dayOf(r.createdAt) === r.day).map((r) => hourOf(r.createdAt));
      const days = [...new Set(rows.map((r) => r.day))];
      const goals = new Set(rows.filter((r) => r.goalMet).map((r) => r.day)).size;
      const books = mine(read);
      const [scored, quizzes, ended] = [mine(reviews), mine(answered), mine(finished).filter((f) => f.real)];
      const sized = (fits: (count: number) => boolean) => works(books.filter((b) => fits(pages.get(pagesKey(b))?.count ?? 0)));
      const works = (all: { title: string }[]) => new Set(all.map((b) => titleKey(b.title))).size;
      const titles = titlesOf(id);
      /** O dia em que terminou cada obra. */
      const endDays = [...new Map(ended.map((f) => [titleKey(f.title), dayOf(f.finishedAt)])).values()];
      // O app escreve a nota dos capítulos da Bíblia e a do fim do livro.
      const habits = rows.map((r) => ({ ...r, noted: Boolean(r.note) && r.note !== FINISHED_NOTE && r.id !== dayCheckinId(id, r.day, "biblia") }));
      return [
        id,
        {
          ...streaks(days, today()),
          days: days.length,
          minutes: sum("minutes"),
          pages: sum("pages"),
          chapters: sum("chapters"),
          blocks: sum("blocks"),
          goals,
          early: hours.filter((h) => h >= 4 && h < 8).length,
          late: hours.filter((h) => h >= 22 || h < 4).length,
          books: works(books),
          // Uma por livro: dois exemplares não contam duas vezes.
          reviews: works(scored),
          essays: works(mine(essays)),
          genres: new Set(books.map((b) => b.genre).filter(Boolean)).size,
          challenges: mine(joined).length,
          wins: winners.filter((w) => w === id).length,
          right: quizzes.reduce((n, a) => n + rightOf(a.questions, a.answers), 0),
          perfect: quizzes.filter((a) => perfect(a.questions, a.answers)).length,
          platinum: platinum.filter((p) => p === id).length,
          ...habitsOf(habits),
          fast: fastReads(ended, habits),
          heavy: sized((n) => n >= HEAVY),
          slim: sized((n) => n > 0 && n <= LIGHT),
          sameAuthor: sameAuthorMost(books),
          sagas: sets.filter((all) => all.every((title) => titles.has(title))).length,
          tens: works(scored.filter((r) => r.score === 100)),
          harsh: works(scored.filter((r) => r.score !== null && r.score <= 40)),
          lent: lent.find((l) => l.userId === id)?.n ?? 0,
          returned: returned.find((l) => l.userId === id)?.n ?? 0,
          authors: new Set(books.map((b) => titleKey(b.author)).filter(Boolean)).size,
          slow: works(ended.filter((f) => dayOf(f.finishedAt) >= addDays(dayOf(f.startedAt), SLOW_DAYS))),
          rereads: ended.filter((f) => mine(finished).some((e) => titleKey(e.title) === titleKey(f.title) && e.finishedAt < f.finishedAt)).length,
          bestHarvest: bestMonthOf(endDays),
          monthsFinished: new Set(endDays.map((d) => d.slice(0, 7))).size,
          doubles: [...Map.groupBy(endDays, (d) => d).values()].filter((all) => all.length > 1).length,
          ...titlesOfAll([...new Map(books.map((b) => [titleKey(b.title), b.title])).values()]),
          sameGenre: mostAlike([...new Map(books.filter((b) => b.genre).map((b) => [titleKey(b.title), b.genre])).values()]),
          goalStreak: streaks(rows.filter((r) => r.goalMet).map((r) => r.day), today()).best,
          scores: new Set(scored.flatMap((r) => r.score ?? [])).size,
          longNotes: habits.filter((h) => h.noted && h.note.length >= LONG_NOTE).length,
          blocksInDay: Math.max(0, ...[...Map.groupBy(rows, (r) => r.day).values()].map((day) => day.reduce((n, r) => n + r.blocks, 0))),
          longEssays: works(mine(essays).filter((e) => e.size >= LONG_ESSAY)),
          lukewarm: works(scored.filter((r) => r.score !== null && r.score >= 50 && r.score <= 70)),
          shelf: shelves.find((s) => s.userId === id)?.n ?? 0,
          wishes: wishes.find((w) => w.userId === id)?.n ?? 0,
          points: pointsOf({ days: days.length, goals, chapters: sum("chapters"), books: works(ended) }),
        },
      ];
    }),
  );
}

/** A sequência e os últimos sete dias, para o cartão da tela inicial. */
export async function getWeek(db: Db, userId: string) {
  const rows = await db.selectDistinct({ day: checkin.day }).from(checkin).where(eq(checkin.userId, userId));
  const [last] = await db.select({ bookId: checkin.bookId }).from(checkin).where(and(eq(checkin.userId, userId), isNotNull(checkin.bookId))).orderBy(desc(checkin.day), desc(checkin.createdAt)).limit(1);
  const days = rows.map((r) => r.day);
  const now = today();
  return { /** O último livro com check-in. */ lastBook: last?.bookId ?? null, ...streaks(days, now), today: days.includes(now), days: Array.from({ length: 7 }, (_, i) => addDays(now, i - 6)).map((day) => ({ day, read: days.includes(day) })) };
}

export type ReadDay = { day: string; minutes: number; pages: number; chapters: number; goalMet: boolean };

/** Quanto li em cada dia, para os quadradinhos do ano. */
export const getReadDays = (db: Db, userId: string, from: string): Promise<ReadDay[]> =>
  db
    .select({
      day: checkin.day,
      minutes: sql<number>`sum(${checkin.minutes})`.mapWith(Number),
      pages: sql<number>`sum(${checkin.pages})`.mapWith(Number),
      chapters: sql<number>`sum(${checkin.chapters})`.mapWith(Number),
      goalMet: sql<boolean>`bool_or(${checkin.goalMet})`,
    })
    .from(checkin)
    .where(and(eq(checkin.userId, userId), gte(checkin.day, from)))
    .groupBy(checkin.day);

// ---- Placar ----

export type Score = { id: string; name: string; image: string | null } & Record<Metric | "metas" | "capitulos" | "biblia" | "acertos" | "avaliacoes" | "resenhas", number>;

const within = (column: SQLWrapper, from: string, to: string) => sql`(${column} at time zone 'America/Sao_Paulo')::date between ${from} and ${to}`;

/** Quanto cada pessoa leu no período. Quem chama confere quem pode ver quem. */
export async function scoresOf(db: Db, ids: string[], from: string, to: string): Promise<Score[]> {
  if (!ids.length) return [];
  const finishedOn = sql`(${reading.finishedAt} at time zone 'America/Sao_Paulo')::date`;
  const [people, logs, chapters, finished, quizzes, reviews, essays] = await Promise.all([
    db.select({ id: user.id, name: user.name, image: user.image }).from(user).where(inArray(user.id, ids)).orderBy(asc(user.name)),
    db
      .select({
        id: checkin.userId,
        dias: sql<number>`count(distinct ${checkin.day})`.mapWith(Number),
        minutos: sql<number>`sum(${checkin.minutes})`.mapWith(Number),
        paginas: sql<number>`sum(${checkin.pages})`.mapWith(Number),
        goals: sql<number>`count(distinct ${checkin.day}) filter (where ${checkin.goalMet})`.mapWith(Number),
      })
      .from(checkin)
      .where(and(inArray(checkin.userId, ids), gte(checkin.day, from), lte(checkin.day, to)))
      .groupBy(checkin.userId),
    db
      .select({ id: checkin.id, userId: checkin.userId, day: checkin.day, chapters: checkin.chapters, title: book.title })
      .from(checkin)
      .leftJoin(book, eq(book.id, checkin.bookId))
      .where(and(inArray(checkin.userId, ids), gte(checkin.day, from), lte(checkin.day, to), gt(checkin.chapters, 0))),
    db
      .select({ userId: reading.userId, title: book.title })
      .from(reading)
      .innerJoin(book, eq(book.id, reading.bookId))
      .where(and(inArray(reading.userId, ids), sql`${finishedOn} between ${from} and ${to}`, reallyRead)),
    db
      .select({ userId: quizResult.userId, key: quizResult.key, answers: quizResult.answers, questions: bookQuiz.questions })
      .from(quizResult)
      .innerJoin(bookQuiz, eq(bookQuiz.key, quizResult.key))
      .where(and(inArray(quizResult.userId, ids), gte(quizResult.day, from), lte(quizResult.day, to))),
    db.select({ userId: review.userId, title: book.title }).from(review).innerJoin(book, eq(book.id, review.bookId)).where(and(inArray(review.userId, ids), within(review.createdAt, from, to))),
    db.select({ userId: essay.userId, title: book.title }).from(essay).innerJoin(book, eq(book.id, essay.bookId)).where(and(inArray(essay.userId, ids), fullEssay, within(essay.createdAt, from, to))),
  ]);
  return people.map((p) => {
    const log = logs.find((l) => l.id === p.id);
    const read = new Set(finished.filter((f) => f.userId === p.id).map((f) => titleKey(f.title)));
    const livros = read.size;
    const chaptersOf = (bible: boolean) => chapters.filter((l) => l.userId === p.id && ofBible(l, l.title) === bible).reduce((n, l) => n + l.chapters, 0);
    const [capitulos, biblia] = [chaptersOf(false), chaptersOf(true)];
    const works = (rows: { userId: string; title: string }[]) => new Set(rows.filter((r) => r.userId === p.id).map((r) => titleKey(r.title))).size;
    return {
      ...p,
      pontos: pointsOf({ days: log?.dias ?? 0, goals: log?.goals ?? 0, chapters: capitulos + biblia, books: livros }),
      dias: log?.dias ?? 0,
      minutos: log?.minutos ?? 0,
      paginas: log?.paginas ?? 0,
      livros,
      metas: log?.goals ?? 0,
      capitulos,
      biblia,
      // Uma por livro, criada no período. Apagar tira os pontos.
      avaliacoes: works(reviews),
      resenhas: works(essays),
      // Só vale o quiz do livro inteiro, terminado no período. O de capítulo pode ser refeito e só existe para quem tem trilha.
      acertos: quizzes.filter((q) => q.userId === p.id && !chapterOf(q.key) && read.has(q.key.split(":")[0]!)).reduce((n, q) => n + rightOf(q.questions, q.answers), 0),
    };
  });
}

/** Eu, a minha família e os meus amigos. */
export async function getCircle(db: Db, userId: string) {
  const [{ members }, friends] = await Promise.all([getHousehold(db, userId), getFriends(db, userId)]);
  return [...new Map([...members, ...friends].map(({ id, name, image }) => [id, { id, name, image }])).values()];
}

/** Junta a cada pessoa as badges. As de empréstimo ficam de fora: a disputa pode ter gente de fora da família. */
export async function withBadges<T extends { id: string }>(db: Db, people: T[]): Promise<(T & Player)[]> {
  const stats = people.length ? await statsOf(db, people.map((p) => p.id)) : new Map<string, ReadingStats>();
  return people.map((p) => ({ ...p, badges: bestBadges(badgesOf(stats.get(p.id)!).filter((b) => !b.loans && !b.shelf)) }));
}
export type Player = { badges: Won[] };

/** Os últimos check-ins de quem está comigo. */
export async function getFeed(db: Db, userId: string) {
  const [circle, shelf, friends] = await Promise.all([getCircle(db, userId), getShelf(db, userId), getFriends(db, userId)]);
  const rows = await db
    .select({
      id: checkin.id,
      userId: checkin.userId,
      name: user.name,
      image: user.image,
      day: checkin.day,
      minutes: checkin.minutes,
      pages: checkin.pages,
      chapters: checkin.chapters,
      blocks: checkin.blocks,
      goalMet: checkin.goalMet,
      won: checkin.won,
      note: checkin.note,
      createdAt: checkin.createdAt,
      book: { id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl, open: sql<boolean>`(${book.removedAt} is null and ${book.privacy} <> 'escondido' and not ${book.houseOnly})` },
    })
    .from(checkin)
    .innerJoin(user, eq(user.id, checkin.userId))
    .leftJoin(book, eq(book.id, checkin.bookId))
    .where(and(inArray(checkin.userId, circle.map((p) => p.id)), gte(checkin.day, addDays(today(), -14))))
    .orderBy(desc(checkin.day), desc(checkin.createdAt))
    .limit(200);
  // O mesmo livro lido em vários momentos do dia é uma linha só, com a soma. Cada check-in continua em logs.
  const groups = Map.groupBy(rows, (r) => `${r.userId} ${r.day} ${r.book?.id ?? ""}`);
  return [...groups].slice(0, 12).map(([key, logs]) => {
    const { userId: who, name, image, day, book: read } = logs[0]!;
    const here = read && shelf.some((b) => b.id === read.id);
    // O que o amigo lê eu já vejo na página dele, se o livro não estiver escondido.
    const seen = read && (here || (read.open && friends.some((f) => f.id === who)));
    const sum = (field: "minutes" | "pages" | "chapters" | "blocks") => logs.reduce((n, l) => n + l[field], 0);
    return {
      key,
      name,
      image,
      day,
      minutes: sum("minutes"),
      pages: sum("pages"),
      chapters: sum("chapters"),
      blocks: sum("blocks"),
      goalMet: logs.some((l) => l.goalMet),
      won: [...new Set(logs.flatMap((l) => l.won))].flatMap(wonByKey),
      logs: logs.map(({ id, minutes, pages, chapters, blocks, goalMet, note, createdAt }) => ({ id, minutes, pages, chapters, blocks, goalMet, note, createdAt })),
      isMine: who === userId,
      book: seen ? { title: read.title, author: read.author, coverUrl: read.coverUrl, href: here ? `/livro/${read.id}` : null } : null,
    };
  });
}
export type FeedItem = Awaited<ReturnType<typeof getFeed>>[number];

// ---- Disputas (challenge) ----

export type ChallengeInput = { name: string; rules: Record<string, number>; startsOn: string; endsOn: string; people: string[] };

const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && addDays(day, 0) === day;

function challengeValues(input: ChallengeInput) {
  const name = clean(input.name, 60);
  if (!name) throw new UserError("Dê um nome para a disputa.");
  const rules = cleanRules({ biblia: 0, ...input.rules });
  if (!rules) throw new UserError("Escolha o que vale ponto, de 0,01 a 1000 cada, com até duas casas depois da vírgula.");
  const { startsOn, endsOn } = input;
  if (!isDay(startsOn) || !isDay(endsOn)) throw new UserError("Escolha o começo e o fim da disputa.");
  if (endsOn < startsOn) throw new UserError("O fim precisa ser depois do começo.");
  if (endsOn > addDays(startsOn, 366)) throw new UserError("Uma disputa dura até um ano.");
  return { name, rules, startsOn, endsOn };
}

/** Só dá para chamar quem é da minha família ou meu amigo. */
async function inviteable(db: Db, userId: string, people: string[]) {
  const circle = new Set((await getCircle(db, userId)).map((p) => p.id));
  return [...new Set(people)].filter((id) => id !== userId && circle.has(id));
}

export async function createChallenge(db: Db, userId: string, input: ChallengeInput) {
  const values = challengeValues(input);
  const people = await inviteable(db, userId, input.people);
  return db.transaction(async (tx) => {
    const [created] = await tx.insert(challenge).values({ ...values, ownerId: userId }).returning({ id: challenge.id });
    const challengeId = created!.id;
    await tx.insert(challengeMember).values([{ challengeId, userId, joinedAt: new Date() }, ...people.map((id) => ({ challengeId, userId: id }))]);
    return challengeId;
  });
}

async function requireOwned(db: Db, userId: string, id: string) {
  const [found] = isUuid(id) ? await db.select().from(challenge).where(and(eq(challenge.id, id), eq(challenge.ownerId, userId))) : [];
  if (!found) throw new UserError("Só quem criou a disputa pode mexer nela.");
  return found;
}

/** Muda a disputa e chama mais gente. Quem já foi chamado continua como está. */
export async function updateChallenge(db: Db, userId: string, id: string, input: ChallengeInput) {
  await requireOwned(db, userId, id);
  const values = challengeValues(input);
  const people = await inviteable(db, userId, input.people);
  await db.transaction(async (tx) => {
    await tx.update(challenge).set(values).where(eq(challenge.id, id));
    if (people.length) await tx.insert(challengeMember).values(people.map((userId) => ({ challengeId: id, userId }))).onConflictDoNothing();
  });
}

export async function deleteChallenge(db: Db, userId: string, id: string) {
  await requireOwned(db, userId, id);
  await db.delete(challenge).where(eq(challenge.id, id));
}

const mineIn = (userId: string, id: string) => and(eq(challengeMember.challengeId, id), eq(challengeMember.userId, userId));

export async function answerChallenge(db: Db, userId: string, id: string, accept: boolean) {
  if (!isUuid(id)) throw new UserError("Disputa não encontrada.");
  const waiting = and(mineIn(userId, id), isNull(challengeMember.joinedAt));
  if (!accept) return void (await db.delete(challengeMember).where(waiting));
  const joined = await db.update(challengeMember).set({ joinedAt: new Date() }).where(waiting).returning({ id: challengeMember.challengeId });
  if (!joined.length) throw new UserError("Esse convite não vale mais.");
}

export async function leaveChallenge(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return;
  const [found] = await db.select({ ownerId: challenge.ownerId }).from(challenge).where(eq(challenge.id, id));
  if (found?.ownerId === userId) throw new UserError("Você criou a disputa. Para sair, apague ela.");
  await db.delete(challengeMember).where(mineIn(userId, id));
}

/** Os convites de disputa que ainda não respondi. Disputa que já acabou não chama mais. */
export const getChallengeInvites = (db: Db, userId: string) =>
  db
    .select({ id: challenge.id, name: challenge.name, metric: challenge.metric, rules: challenge.rules, startsOn: challenge.startsOn, endsOn: challenge.endsOn, fromName: user.name })
    .from(challengeMember)
    .innerJoin(challenge, eq(challenge.id, challengeMember.challengeId))
    .innerJoin(user, eq(user.id, challenge.ownerId))
    .where(and(eq(challengeMember.userId, userId), isNull(challengeMember.joinedAt), gte(challenge.endsOn, today())))
    .orderBy(asc(challenge.createdAt));

async function withScores(db: Db, found: (typeof challenge.$inferSelect)[]) {
  if (!found.length) return [];
  const members = await db
    .select({ challengeId: challengeMember.challengeId, id: user.id, name: user.name, joinedAt: challengeMember.joinedAt })
    .from(challengeMember)
    .innerJoin(user, eq(user.id, challengeMember.userId))
    .where(inArray(challengeMember.challengeId, found.map((c) => c.id)))
    .orderBy(asc(user.name));
  return Promise.all(
    found.map(async (c) => {
      const all = members.filter((m) => m.challengeId === c.id);
      return {
        ...c,
        waiting: all.filter((m) => !m.joinedAt).map(({ id, name }) => ({ id, name })),
        scores: (await scoresOf(db, all.filter((m) => m.joinedAt).map((m) => m.id), c.startsOn, c.endsOn)).map((s) => ({ ...s, pontos: scoreBy(rulesOf(c), s) })),
      };
    }),
  );
}
export type Challenge = Awaited<ReturnType<typeof withScores>>[number];

const joinedBy = (userId: string) => sql`exists (select 1 from ${challengeMember} m where m.challenge_id = ${challenge.id} and m.user_id = ${userId} and m.joined_at is not null)`;

/** Os livros que terminei no período, para o quiz deles. */
export async function finishedIn(db: Db, userId: string, from: string, to: string) {
  const rows = await db
    .select({ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl })
    .from(reading)
    .innerJoin(book, eq(book.id, reading.bookId))
    .where(and(eq(reading.userId, userId), sql`(${reading.finishedAt} at time zone 'America/Sao_Paulo')::date between ${from} and ${to}`, reallyRead))
    .orderBy(desc(reading.finishedAt));
  const shelf = new Set((await getShelf(db, userId)).map((b) => b.id));
  return groupWorks(rows.filter((b) => shelf.has(b.id))).map((same) => same[0]!);
}

/** Estou em uma disputa andando que conta capítulos da Bíblia. */
export async function inBibleChallenge(db: Db, userId: string) {
  const open = await db.select({ metric: challenge.metric, rules: challenge.rules }).from(challenge).where(and(joinedBy(userId), lte(challenge.startsOn, today()), gte(challenge.endsOn, today())));
  return open.map(rulesOf).some((r) => (countsBibleApart(r) ? r.biblia : r.capitulo));
}

/** As disputas em que estou: as que acabam antes primeiro, e no fim as encerradas. */
export async function getChallenges(db: Db, userId: string) {
  const found = await db.select().from(challenge).where(joinedBy(userId)).orderBy(desc(challenge.endsOn)).limit(20);
  const now = today();
  const [open, closed] = [found.filter((c) => c.endsOn >= now).reverse(), found.filter((c) => c.endsOn < now)];
  return withScores(db, [...open, ...closed]);
}

export async function getChallenge(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  const found = await db.select().from(challenge).where(and(eq(challenge.id, id), joinedBy(userId)));
  return (await withScores(db, found))[0] ?? null;
}

/** De onde veio cada ponto da disputa: uma linha por pessoa, dia e livro. A soma das linhas é o placar. */
export async function getChallengeLog(db: Db, userId: string, found: Challenge) {
  const ids = found.scores.map((s) => s.id);
  if (!ids.length) return [];
  const { startsOn: from, endsOn: to } = found;
  const rules = rulesOf(found);
  const columns = { id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl, open: sql<boolean>`(${book.removedAt} is null and ${book.privacy} <> 'escondido' and not ${book.houseOnly})` };
  const [logs, finished, quizzes, reviews, essays, shelf, friends, circle] = await Promise.all([
    db
      .select({ id: checkin.id, userId: checkin.userId, day: checkin.day, minutes: checkin.minutes, pages: checkin.pages, chapters: checkin.chapters, goalMet: checkin.goalMet, book: columns })
      .from(checkin)
      .leftJoin(book, eq(book.id, checkin.bookId))
      .where(and(inArray(checkin.userId, ids), gte(checkin.day, from), lte(checkin.day, to)))
      .orderBy(asc(checkin.createdAt)),
    db
      .select({ userId: reading.userId, at: reading.finishedAt, book: columns })
      .from(reading)
      .innerJoin(book, eq(book.id, reading.bookId))
      .where(and(inArray(reading.userId, ids), sql`(${reading.finishedAt} at time zone 'America/Sao_Paulo')::date between ${from} and ${to}`, reallyRead))
      .orderBy(asc(reading.finishedAt)),
    db
      .select({ userId: quizResult.userId, day: quizResult.day, key: quizResult.key, answers: quizResult.answers, questions: bookQuiz.questions })
      .from(quizResult)
      .innerJoin(bookQuiz, eq(bookQuiz.key, quizResult.key))
      .where(and(inArray(quizResult.userId, ids), gte(quizResult.day, from), lte(quizResult.day, to))),
    db.select({ userId: review.userId, at: review.createdAt, book: columns }).from(review).innerJoin(book, eq(book.id, review.bookId)).where(and(inArray(review.userId, ids), within(review.createdAt, from, to))).orderBy(asc(review.createdAt)),
    db.select({ userId: essay.userId, at: essay.createdAt, book: columns }).from(essay).innerJoin(book, eq(book.id, essay.bookId)).where(and(inArray(essay.userId, ids), fullEssay, within(essay.createdAt, from, to))).orderBy(asc(essay.createdAt)),
    getShelf(db, userId),
    getFriends(db, userId),
    getCircle(db, userId),
  ]);
  type Read = NonNullable<(typeof logs)[number]["book"]>;
  type Row = { who: string; day: string; book: Read | null; bible: boolean; counts: Partial<Record<RuleId, number>> };
  const rows = new Map<string, Row>();
  const add = (who: string, day: string, read: Read | null, bible: boolean, rule: RuleId, many: number) => {
    if (!rules[rule] || !many) return;
    const key = `${who} ${day} ${bible ? "biblia" : read ? titleKey(read.title) : ""}`;
    const row = rows.get(key) ?? { who, day, book: read, bible, counts: {} };
    row.counts[rule] = (row.counts[rule] ?? 0) + many;
    rows.set(key, row);
  };
  /** O que vale uma vez só: o dia, a meta do dia, o livro. */
  const seen = new Set<string>();
  const once = (key: string) => !seen.has(key) && Boolean(seen.add(key));
  for (const l of logs) {
    const bible = l.id === dayCheckinId(l.userId, l.day, "biblia");
    const count = (rule: RuleId, many: number) => add(l.userId, l.day, l.book, bible, rule, many);
    count("pagina", l.pages);
    count("minuto", l.minutes);
    count(countsBibleApart(rules) && ofBible(l, l.book?.title) ? "biblia" : "capitulo", l.chapters);
    if (once(`dia ${l.userId} ${l.day}`)) count("dia", 1);
    if (l.goalMet && once(`meta ${l.userId} ${l.day}`)) count("meta", 1);
  }
  const read = new Map<string, Read>();
  for (const f of finished) {
    const key = `${f.userId} ${titleKey(f.book.title)}`;
    if (read.has(key)) continue;
    read.set(key, f.book);
    add(f.userId, dayOf(f.at!), f.book, false, "livro", 1);
  }
  for (const q of quizzes) {
    const about = !chapterOf(q.key) && read.get(`${q.userId} ${q.key.split(":")[0]}`);
    if (about) add(q.userId, q.day, about, false, "quiz", rightOf(q.questions, q.answers));
  }
  for (const r of reviews) if (once(`avaliacao ${r.userId} ${titleKey(r.book.title)}`)) add(r.userId, dayOf(r.at), r.book, false, "avaliacao", 1);
  for (const e of essays) if (once(`resenha ${e.userId} ${titleKey(e.book.title)}`)) add(e.userId, dayOf(e.at), e.book, false, "resenha", 1);

  const near = new Set(circle.map((p) => p.id));
  return [...rows].map(([key, { who, day, book: about, bible, counts }]) => {
    const here = about && shelf.some((b) => b.id === about.id);
    // A mesma regra do resto do app: o nome do livro só aparece para quem já podia ver.
    const shown = about && (who === userId || here || (about.open && friends.some((f) => f.id === who)));
    const used = RULES.filter((r) => counts[r.id]);
    return {
      key,
      who,
      day,
      title: shown ? about.title : about ? "Um livro" : bible && (who === userId || near.has(who)) ? "Bíblia" : "Leitura",
      book: shown ? { title: about.title, author: about.author, coverUrl: about.coverUrl, href: here ? `/livro/${about.id}` : null } : null,
      parts: used.map((r) => (r.id === "livro" ? "livro terminado" : r.id === "dia" ? "dia com leitura" : r.id === "meta" ? "meta batida" : `${counts[r.id]!.toLocaleString("pt-BR")} ${counts[r.id] === 1 ? r.one : r.many}`)).join(", "),
      points: cents(used.reduce((sum, r) => sum + rules[r.id]! * counts[r.id]!, 0)),
    };
  }).sort((a, b) => b.day.localeCompare(a.day) || b.points - a.points);
}
export type LogRow = Awaited<ReturnType<typeof getChallengeLog>>[number];
