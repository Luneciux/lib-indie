import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { book, reading, readYear, review, reviewAudio, user } from "@/db/schema";
import { audioProblem, audioType, MAX_AUDIO } from "./audio";
import { forgetFinish } from "./finish";
import { friendsOfMine } from "./friends";
import { getBook, getShelf, householdIds, UserError, visibleTo } from "./library";
import { cleanAnswers, cleanExtras, scoreFrom } from "./review-score";
import { groupWorks, sameWork } from "./title";

/** O livro e os outros exemplares dele nas minhas casas. */
export async function getCopies(db: Db, userId: string, target: { title: string; author: string }) {
  return (await getShelf(db, userId)).filter((b) => sameWork(b, target));
}

async function requireBook(db: Db, userId: string, bookId: string) {
  const found = await getBook(db, userId, bookId);
  if (!found) throw new UserError("Livro não encontrado.");
  return found;
}

// ---- Lendo agora ----

export async function startReading(db: Db, userId: string, bookId: string) {
  await requireBook(db, userId, bookId);
  await db.insert(reading).values({ userId, bookId }).onConflictDoNothing();
}

/** Põe vários livros da estante em Estou lendo. */
export async function startMany(db: Db, userId: string, bookIds: string[]) {
  const picked = new Set(bookIds);
  const visible = (await getShelf(db, userId)).filter((b) => picked.has(b.id));
  if (visible.length) await db.insert(reading).values(visible.map((b) => ({ userId, bookId: b.id }))).onConflictDoNothing();
}

const openReading = (userId: string, bookId: string) =>
  and(eq(reading.userId, userId), eq(reading.bookId, bookId), isNull(reading.finishedAt));

export async function finishReading(db: Db, userId: string, bookId: string) {
  await requireBook(db, userId, bookId);
  await db.update(reading).set({ finishedAt: new Date(), counts: true }).where(openReading(userId, bookId));
}

/** O primeiro check-in de um livro que a pessoa nunca marcou põe ele em Estou lendo. Quem relê escolhe "Ler de novo". */
export async function openOnCheckin(db: Db, userId: string, target: { id: string; title: string; author: string }) {
  const ids = (await getCopies(db, userId, target)).map((c) => c.id);
  const [readings, reviews] = await Promise.all([
    db.select({ id: reading.id }).from(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, ids))).limit(1),
    db.select({ id: review.bookId }).from(review).where(and(eq(review.userId, userId), inArray(review.bookId, ids))).limit(1),
  ]);
  if (!readings.length && !reviews.length) await startReading(db, userId, target.id);
}

/** Largou o livro: a leitura não conta como terminada. */
export async function stopReading(db: Db, userId: string, bookId: string) {
  await requireBook(db, userId, bookId);
  await db.delete(reading).where(openReading(userId, bookId));
}

/** O que cada pessoa das minhas casas está lendo, do mais recente para o mais antigo. */
export async function getReadingNow(db: Db, userId: string) {
  const household = await householdIds(db, userId);
  return db
    .select({ bookId: reading.bookId, userId: reading.userId, name: user.name, image: user.image, startedAt: reading.startedAt })
    .from(reading)
    .innerJoin(user, eq(user.id, reading.userId))
    .innerJoin(book, eq(book.id, reading.bookId))
    .where(and(isNull(reading.finishedAt), inArray(reading.userId, household), visibleTo(userId, household)))
    .orderBy(desc(reading.startedAt));
}

/** Tudo que já li, estou lendo ou avaliei. */
export async function getMyReads(db: Db, userId: string) {
  const [reads, reviews] = await Promise.all([
    db.selectDistinct({ bookId: reading.bookId }).from(reading).where(eq(reading.userId, userId)),
    db.select({ bookId: review.bookId, score: review.score }).from(review).where(eq(review.userId, userId)),
  ]);
  return [...reviews, ...reads.filter((r) => !reviews.some((x) => x.bookId === r.bookId)).map((r) => ({ ...r, score: null }))];
}

/** Se já terminei algum destes exemplares. */
export async function hasRead(db: Db, userId: string, bookIds: string[]) {
  if (!bookIds.length) return false;
  const found = await db
    .select({ id: reading.id })
    .from(reading)
    .where(and(eq(reading.userId, userId), inArray(reading.bookId, bookIds), isNotNull(reading.finishedAt)))
    .limit(1);
  return found.length > 0;
}

/** As minhas leituras terminadas destes exemplares: se alguma entra nas métricas, e se alguma foi terminada no app, e não só marcada. */
export async function getMetrics(db: Db, userId: string, bookIds: string[]) {
  const ended = await db.select().from(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, bookIds), isNotNull(reading.finishedAt)));
  return { read: ended.length > 0, counts: ended.some((r) => r.counts), finished: ended.some((r) => r.counts && r.finishedAt! > r.startedAt) };
}

/** Põe nas métricas o que só foi marcado como lido, ou tira. O que foi terminado no app sai pelo histórico, com o dia que marcou. */
export async function setCounts(db: Db, userId: string, bookId: string, counts: boolean) {
  const target = await requireBook(db, userId, bookId);
  const ids = (await getCopies(db, userId, target)).map((c) => c.id);
  if (!counts && (await getMetrics(db, userId, ids)).finished) throw new UserError("Você terminou este livro pelo app. Para tirar, use Meu histórico com o livro.");
  await db.update(reading).set({ counts }).where(and(eq(reading.userId, userId), inArray(reading.bookId, ids), isNotNull(reading.finishedAt)));
}

/** Uma linha por obra da estante, dizendo se já li. Quem avaliou leu. */
export async function getReadShelf(db: Db, userId: string) {
  const [shelf, readings, reviews] = await Promise.all([
    getShelf(db, userId),
    db.select({ bookId: reading.bookId, startedAt: reading.startedAt, finishedAt: reading.finishedAt }).from(reading).where(eq(reading.userId, userId)),
    db.select({ bookId: review.bookId }).from(review).where(eq(review.userId, userId)),
  ]);
  const finished = new Set(readings.filter((r) => r.finishedAt).map((r) => r.bookId));
  const open = new Map(readings.filter((r) => !r.finishedAt).map((r) => [r.bookId, r.startedAt]));
  const reviewed = new Set(reviews.map((r) => r.bookId));
  return groupWorks(shelf).map((copies) => {
    const has = (ids: { has(id: string): boolean }) => copies.some((c) => ids.has(c.id));
    const { id, title, author } = copies[0]!;
    return {
      id,
      title,
      author,
      coverUrl: copies.find((c) => c.coverUrl)?.coverUrl ?? null,
      read: has(finished) || has(reviewed),
      reviewed: has(reviewed),
      reading: has(open),
      /** O exemplar que estou lendo, que pode não ser o primeiro. */
      readingId: copies.find((c) => open.has(c.id))?.id ?? null,
      since: copies.map((c) => open.get(c.id)).find((d) => d !== undefined) ?? null,
      finishedAt: Math.max(0, ...readings.filter((r) => r.finishedAt && copies.some((c) => c.id === r.bookId)).map((r) => r.finishedAt!.getTime())),
    };
  });
}

type ReadBook = Awaited<ReturnType<typeof getReadShelf>>[number];

/** O que estou lendo, do último que comecei para trás. */
export const readingOf = (books: ReadBook[]) => books.filter((b) => b.reading).sort((a, b) => b.since!.getTime() - a.since!.getTime());

/** O que já li e ainda não avaliei, do último que terminei para trás. */
export const toReview = (books: ReadBook[]) =>
  books.filter((b) => b.read && !b.reviewed && !b.reading).sort((a, b) => b.finishedAt - a.finishedAt);

/** Marca e desmarca vários livros como lidos. Vale para a obra, em qualquer exemplar. counts diz se os marcados entram nas métricas. */
export async function setRead(db: Db, userId: string, read: string[], unread: string[], counts = true) {
  const shelf = await getShelf(db, userId);
  const copiesOf = (ids: string[]) => {
    const picked = new Set(ids);
    return groupWorks(shelf).filter((copies) => copies.some((c) => picked.has(c.id))).map((copies) => copies.map((c) => c.id));
  };
  const [done, undone] = [copiesOf(read), copiesOf(unread)];
  const mine = (ids: string[]) => and(eq(reading.userId, userId), inArray(reading.bookId, ids));
  if (undone.length) await forgetFinish(db, userId, await db.select().from(reading).where(mine(undone.flat())));
  await db.transaction(async (tx) => {
    if (undone.length) {
      await tx.delete(reading).where(and(mine(undone.flat()), isNotNull(reading.finishedAt)));
      await tx.delete(readYear).where(and(eq(readYear.userId, userId), inArray(readYear.bookId, undone.flat())));
    }
    if (!done.length) return;
    const now = new Date();
    // O que estava lendo termina aqui, em vez de virar outra leitura.
    await tx.update(reading).set({ finishedAt: now, counts }).where(and(mine(done.flat()), isNull(reading.finishedAt)));
    const before = new Set((await tx.select({ bookId: reading.bookId }).from(reading).where(mine(done.flat()))).map((r) => r.bookId));
    const fresh = done.filter((copies) => !copies.some((id) => before.has(id)));
    if (fresh.length) await tx.insert(reading).values(fresh.map(([bookId]) => ({ userId, bookId: bookId!, startedAt: now, finishedAt: now, counts })));
  });
}

// ---- Avaliações ----

export async function readAudio(file: File) {
  const problem = audioProblem(file, MAX_AUDIO);
  if (problem) throw new UserError(problem);
  return { type: audioType(file)!, data: new Uint8Array(await file.arrayBuffer()) };
}

export type ReviewInput = {
  answers: unknown;
  /** Perguntas que a IA fez, quando a avaliação teve ajuda dela. */
  questions?: unknown;
  /** Nota ajustada pela pessoa, de 0 a 100. Sem ela, vale a que sai das respostas. */
  score?: number | null;
  comment: string;
  /** null apaga o áudio, undefined deixa como está. */
  audio?: { type: string; data: Uint8Array } | null;
};

export async function saveReview(db: Db, userId: string, bookId: string, input: ReviewInput) {
  const target = await requireBook(db, userId, bookId);
  const questions = cleanExtras(input.questions);
  const answers = cleanAnswers(input.answers, questions);
  const score = input.score ?? scoreFrom(answers, questions);
  if (score !== null && (!Number.isInteger(score) || score < 0 || score > 100)) throw new UserError("Nota inválida.");
  const comment = input.comment.trim().slice(0, 4000);
  const copies = (await getCopies(db, userId, target)).map((b) => b.id);

  await db.transaction(async (tx) => {
    // Uma opinião por obra: se avaliei outro exemplar, é aquela que muda.
    const [before] = await tx
      .select({ bookId: review.bookId })
      .from(review)
      .where(and(eq(review.userId, userId), inArray(review.bookId, copies)))
      .limit(1);
    const id = before?.bookId ?? bookId;
    // Nota, texto ou áudio: qualquer um basta, também o áudio que já estava lá.
    if (score === null && !comment && !input.audio) {
      const kept =
        input.audio === undefined &&
        (await tx.select({ id: reviewAudio.bookId }).from(reviewAudio).where(and(eq(reviewAudio.userId, userId), eq(reviewAudio.bookId, id)))).length > 0;
      if (!kept) throw new UserError("Dê uma nota, escreva ou grave o que achou.");
    }
    const values = { answers, questions, score, comment, updatedAt: new Date() };
    await tx
      .insert(review)
      .values({ userId, bookId: id, ...values })
      .onConflictDoUpdate({ target: [review.userId, review.bookId], set: values });
    if (input.audio === undefined) return;
    await tx.delete(reviewAudio).where(and(eq(reviewAudio.userId, userId), eq(reviewAudio.bookId, id)));
    if (input.audio) await tx.insert(reviewAudio).values({ userId, bookId: id, ...input.audio });
  });
}

export async function deleteReview(db: Db, userId: string, bookId: string) {
  const target = await requireBook(db, userId, bookId);
  const copies = (await getCopies(db, userId, target)).map((b) => b.id);
  await db.transaction(async (tx) => {
    await tx.delete(review).where(and(eq(review.userId, userId), inArray(review.bookId, copies)));
    await tx.delete(reviewAudio).where(and(eq(reviewAudio.userId, userId), inArray(reviewAudio.bookId, copies)));
  });
}

/** Avaliações destes livros feitas por estas pessoas. Quem chama confere o que pode ser visto. */
export async function reviewsOf(db: Db, bookIds: string[], reviewers: string[]) {
  if (!bookIds.length || !reviewers.length) return [];
  return db
    .select({
      bookId: review.bookId,
      userId: review.userId,
      name: user.name,
      image: user.image,
      answers: review.answers,
      questions: review.questions,
      score: review.score,
      comment: review.comment,
      updatedAt: review.updatedAt,
      hasAudio: sql<boolean>`${reviewAudio.userId} is not null`,
    })
    .from(review)
    .innerJoin(user, eq(user.id, review.userId))
    .leftJoin(reviewAudio, and(eq(reviewAudio.userId, review.userId), eq(reviewAudio.bookId, review.bookId)))
    .where(and(inArray(review.bookId, bookIds), inArray(review.userId, reviewers)))
    .orderBy(asc(review.updatedAt));
}

/** O áudio, se eu puder ver o livro e quem falou for da minha família ou meu amigo. */
export async function getReviewAudio(db: Db, viewerId: string, reviewerId: string, bookId: string) {
  const mine = await getBook(db, viewerId, bookId);
  const allowed =
    (mine && (await householdIds(db, viewerId)).includes(reviewerId)) ||
    (await friendsOfMine(db, viewerId)).some((f) => f.id === reviewerId && f.books.some((b) => b.id === bookId));
  if (!allowed) return null;
  const [found] = await db
    .select({ type: reviewAudio.type, data: reviewAudio.data })
    .from(reviewAudio)
    .where(and(eq(reviewAudio.userId, reviewerId), eq(reviewAudio.bookId, bookId)));
  return found ?? null;
}
