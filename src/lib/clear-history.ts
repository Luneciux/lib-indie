import { and, eq, gte, inArray, isNotNull, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db";
import { bibleRead, checkin, essay, quizResult, reading, readingGoal, readYear, review, reviewAudio, roadmap, roadmapBook } from "@/db/schema";
import { badgesOf } from "./badges";
import { dayCheckinId, getStats } from "./checkins";
import { today } from "./dates";
import { getBook, UserError } from "./library";
import { quizKey } from "./quiz";
import { getCopies } from "./reading";
import { sameWork } from "./title";

// Apagar o que a pessoa fez lendo, em um livro ou em todos. Não tem volta.
// Só sai o que é dela. Os livros, as listas, a família, a fila e os empréstimos ficam.

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Um check-in guarda as badges que vieram com ele. As que não valem mais saem de lá. */
async function dropLostBadges(db: Db, userId: string) {
  const level = new Map(badgesOf(await getStats(db, userId)).map((b) => [b.id, b.level]));
  const rows = await db.select({ id: checkin.id, won: checkin.won }).from(checkin).where(and(eq(checkin.userId, userId), ne(checkin.won, sql`'{}'::text[]`)));
  for (const { id, won } of rows) {
    const kept = won.filter((key) => Number(key.split(":")[1]) <= (level.get(key.split(":")[0]!) ?? 0));
    if (kept.length < won.length) await db.update(checkin).set({ won: kept }).where(eq(checkin.id, id));
  }
}

// ---- Um livro ----

export type BookParts = { review: boolean; essay: boolean };

/** Tudo o que fiz com esta obra, em qualquer exemplar que eu veja. */
export async function clearBookHistory(db: Db, userId: string, bookId: string, parts: BookParts) {
  const target = await getBook(db, userId, bookId);
  if (!target) throw new UserError("Livro não encontrado.");
  const ids = (await getCopies(db, userId, target)).map((b) => b.id);
  await db.transaction(async (tx) => {
    await tx.delete(checkin).where(and(eq(checkin.userId, userId), inArray(checkin.bookId, ids)));
    await tx.delete(readingGoal).where(and(eq(readingGoal.userId, userId), inArray(readingGoal.bookId, ids)));
    await tx.delete(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, ids)));
    await tx.delete(readYear).where(and(eq(readYear.userId, userId), inArray(readYear.bookId, ids)));
    await tx.delete(quizResult).where(and(eq(quizResult.userId, userId), eq(quizResult.key, quizKey(target))));
    if (parts.review) await dropReviews(tx, userId, inArray(review.bookId, ids), inArray(reviewAudio.bookId, ids));
    if (parts.essay) await tx.delete(essay).where(and(eq(essay.userId, userId), inArray(essay.bookId, ids)));
    // No plano o livro continua, do começo.
    const planned = (await myPlanBooks(tx, userId)).filter((b) => (b.bookId && ids.includes(b.bookId)) || sameWork(b, target)).map((b) => b.id);
    if (planned.length) await tx.update(roadmapBook).set({ page: 0, pageOn: null, pageFrom: 0, doneOn: null }).where(inArray(roadmapBook.id, planned));
  });
  await dropLostBadges(db, userId);
}

const myPlanBooks = (db: Tx | Db, userId: string) =>
  db
    .select({ id: roadmapBook.id, bookId: roadmapBook.bookId, title: roadmapBook.title, author: roadmapBook.author, page: roadmapBook.page, pageOn: roadmapBook.pageOn, doneOn: roadmapBook.doneOn, plan: roadmap.name, planId: roadmap.id })
    .from(roadmapBook)
    .innerJoin(roadmap, eq(roadmap.id, roadmapBook.roadmapId))
    .where(eq(roadmap.userId, userId));
export const planBooksOf = async (db: Db, userId: string, book: { title: string; author: string }, ids: string[]) =>
  (await myPlanBooks(db, userId)).filter((b) => (b.bookId && ids.includes(b.bookId)) || sameWork(b, book));

async function dropReviews(tx: Tx, userId: string, which?: SQL, audio?: SQL) {
  await tx.delete(reviewAudio).where(and(eq(reviewAudio.userId, userId), audio));
  await tx.delete(review).where(and(eq(review.userId, userId), which));
}

// ---- A conta toda ----

export const CLEAR_PARTS = [
  { id: "ritmo", label: "Check-ins, cronômetro, metas e quiz", about: "Saem também os pontos, a sequência e as badges que vieram deles" },
  { id: "biblia", label: "Capítulos da Bíblia lidos aqui", about: "O que você marcou como já lido antes continua" },
  { id: "leituras", label: "Livros que comecei ou terminei", about: "Saem de Estou lendo, e o que terminou deixa de valer ponto" },
  { id: "lidos", label: "Livros que só marquei como lidos", about: "Saem de Já li. Com Tudo, sai também o ano em que você disse que leu" },
  { id: "avaliacoes", label: "Avaliações e áudios", about: "Quem avaliou leu: com a avaliação, o livro continua em Já li" },
  { id: "resenhas", label: "Resenhas", about: "O texto some para todos" },
] as const;
export type ClearPart = (typeof CLEAR_PARTS)[number]["id"];

/** Os check-ins que vieram da página da Bíblia: um por dia, com id próprio. */
async function bibleCheckins(db: Tx | Db, userId: string) {
  const days = await db.selectDistinct({ day: checkin.day }).from(checkin).where(eq(checkin.userId, userId));
  return days.map(({ day }) => dayCheckinId(userId, day, "biblia"));
}

/** Uma leitura marcada direto como lida começa e termina no mesmo instante. */
const onlyMarked = sql`${reading.finishedAt} is not null and ${reading.finishedAt} = ${reading.startedAt}`;
const reallyRead = sql`(${reading.finishedAt} is null or ${reading.finishedAt} <> ${reading.startedAt})`;

/** O que entra em cada parte. Com `day`, só o que foi feito nele. */
function scope(userId: string, bible: string[], day: string | null) {
  const from = day ? new Date(`${day}T00:00:00-03:00`) : null;
  const notBible = bible.length ? notInArray(checkin.id, bible) : undefined;
  return {
    from,
    checkins: and(eq(checkin.userId, userId), notBible, from ? gte(checkin.createdAt, from) : undefined),
    goals: and(eq(readingGoal.userId, userId), from ? gte(readingGoal.createdAt, from) : undefined),
    quizzes: and(eq(quizResult.userId, userId), day ? eq(quizResult.day, day) : undefined),
    bible: and(eq(bibleRead.userId, userId), day ? eq(bibleRead.day, day) : isNotNull(bibleRead.day)),
    readings: and(eq(reading.userId, userId), reallyRead, from ? or(gte(reading.startedAt, from), gte(reading.finishedAt, from)) : undefined),
    marked: and(eq(reading.userId, userId), onlyMarked, from ? gte(reading.finishedAt, from) : undefined),
    reviews: and(eq(review.userId, userId), from ? gte(review.updatedAt, from) : undefined),
    essays: and(eq(essay.userId, userId), from ? gte(essay.updatedAt, from) : undefined),
  };
}

/** Quantos itens cada parte tem, no total e hoje. */
export async function countClearable(db: Db, userId: string): Promise<Record<"tudo" | "hoje", Record<ClearPart, number>>> {
  const bible = await bibleCheckins(db, userId);
  const count = async (day: string | null) => {
    const s = scope(userId, bible, day);
    const [checkins, goals, quizzes, biblia, leituras, lidos, avaliacoes, resenhas] = await Promise.all([
      db.$count(checkin, s.checkins),
      db.$count(readingGoal, s.goals),
      db.$count(quizResult, s.quizzes),
      db.$count(bibleRead, s.bible),
      db.$count(reading, s.readings),
      // O mesmo livro pode estar marcado como lido e ter o ano: conta uma vez.
      Promise.all([
        db.select({ id: reading.bookId }).from(reading).where(s.marked),
        day ? [] : db.select({ id: readYear.bookId }).from(readYear).where(eq(readYear.userId, userId)),
      ]).then((rows) => new Set(rows.flat().map((r) => r.id)).size),
      db.$count(review, s.reviews),
      db.$count(essay, s.essays),
    ]);
    return { ritmo: checkins + goals + quizzes, biblia, leituras, lidos, avaliacoes, resenhas };
  };
  const [tudo, hoje] = await Promise.all([count(null), count(today())]);
  return { tudo, hoje };
}

export async function clearMyHistory(db: Db, userId: string, input: { parts: string[]; todayOnly: boolean }) {
  const parts = new Set(CLEAR_PARTS.map((p) => p.id).filter((id) => input.parts.includes(id)));
  if (!parts.size) throw new UserError("Escolha o que apagar.");
  const day = input.todayOnly ? today() : null;
  await db.transaction(async (tx) => {
    const bible = await bibleCheckins(tx, userId);
    const s = scope(userId, bible, day);
    const plans = (await myPlanBooks(tx, userId)).map((b) => b.id);
    if (parts.has("ritmo")) {
      await tx.delete(checkin).where(s.checkins);
      await tx.delete(readingGoal).where(s.goals);
      await tx.delete(quizResult).where(s.quizzes);
      if (plans.length) {
        const pages = inArray(roadmapBook.id, plans);
        // Só hoje: volta para a página em que o dia começou.
        if (day) await tx.update(roadmapBook).set({ page: sql`${roadmapBook.pageFrom}`, pageOn: null }).where(and(pages, eq(roadmapBook.pageOn, day)));
        else await tx.update(roadmapBook).set({ page: 0, pageOn: null, pageFrom: 0 }).where(pages);
      }
    }
    if (parts.has("biblia")) {
      await tx.delete(bibleRead).where(s.bible);
      const gone = day ? [dayCheckinId(userId, day, "biblia")] : bible;
      if (gone.length) await tx.delete(checkin).where(and(eq(checkin.userId, userId), inArray(checkin.id, gone)));
    }
    if (parts.has("leituras")) {
      await tx.delete(reading).where(s.from ? and(s.readings, gte(reading.startedAt, s.from)) : s.readings);
      // Começou antes e terminou hoje: volta a ficar aberta.
      if (s.from) await tx.update(reading).set({ finishedAt: null }).where(s.readings);
      if (plans.length) await tx.update(roadmapBook).set({ doneOn: null }).where(and(inArray(roadmapBook.id, plans), day ? eq(roadmapBook.doneOn, day) : isNotNull(roadmapBook.doneOn)));
    }
    if (parts.has("lidos")) {
      await tx.delete(reading).where(s.marked);
      // O ano em que a pessoa disse que leu não guarda quando ela respondeu.
      if (!day) await tx.delete(readYear).where(eq(readYear.userId, userId));
    }
    if (parts.has("avaliacoes")) {
      const gone = await tx.select({ id: review.bookId }).from(review).where(s.reviews);
      if (gone.length) {
        const ids = gone.map((r) => r.id);
        await dropReviews(tx, userId, inArray(review.bookId, ids), inArray(reviewAudio.bookId, ids));
      }
    }
    if (parts.has("resenhas")) await tx.delete(essay).where(s.essays);
  });
  await dropLostBadges(db, userId);
}
