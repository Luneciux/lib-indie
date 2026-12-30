import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { book, bookQuiz, checkin, quizResult, readingGoal, review, type QuizQuestion } from "@/db/schema";
import { today } from "./dates";
import { getGoal } from "./goals";
import { getBook, UserError } from "./library";
import { BATCH, cleanList, enough, passed, rightOf, type Chapter } from "./quiz-score";
import { getCopies, hasRead } from "./reading";
import { titleKey } from "./title";
import { firstAuthor, surname } from "./wiki";

// Um quiz por obra e um por capítulo, iguais para todo mundo: a IA é chamada uma vez por livro, e não uma vez por pessoa.
// As respostas certas só saem do servidor depois que a pessoa respondeu.
// O do livro só dá para responder uma vez, porque vale nas disputas. O do capítulo pode ser refeito até passar.

/** A IA que não conhecia o livro ganha outra chance depois disso. */
const TRY_AGAIN = 7 * 86_400_000;

type Work = { title: string; author: string };
export const quizKey = (work: Work) => `${titleKey(work.title)}:${surname(firstAuthor(work.author))}`;
/** Edições diferentes dividem o livro de outro jeito, então o total e o nome entram na chave. */
const chapterKey = (work: Work, chapter: Chapter, total: number) => `${quizKey(work)}:${chapter.number}de${total}:${titleKey(chapter.name).slice(0, 60)}`;
export const chapterOf = (key: string) => Number(key.split(":")[2]?.split("de")[0] ?? 0);

/** O que o quiz pergunta: o livro, que eu já li, ou um capítulo da minha trilha, também lido. */
export async function quizSpot(db: Db, userId: string, bookId: string, number = 0) {
  const found = await getBook(db, userId, bookId);
  if (!found) throw new UserError("Livro não encontrado.");
  if (!number) {
    const ids = (await getCopies(db, userId, found)).map((b) => b.id);
    const reviewed = async () => (await db.select({ id: review.bookId }).from(review).where(eq(review.userId, userId))).some((r) => ids.includes(r.id));
    if (!(await hasRead(db, userId, ids)) && !(await reviewed())) throw new UserError("O quiz abre quando você marcar o livro como lido.");
    return { book: found, key: quizKey(found), chapter: null, next: [] };
  }
  const goal = await getGoal(db, userId, bookId);
  if (!goal || !Number.isInteger(number) || number < 1 || number > goal.chapters) throw new UserError("Este capítulo não está na sua trilha.");
  if (number > goal.done) throw new UserError("O quiz abre quando você marcar o capítulo como lido.");
  const at = (n: number) => {
    const chapter = { number: n, name: goal.names[n - 1] ?? "" };
    return { chapter, key: chapterKey(found, chapter, goal.chapters) };
  };
  return { book: found, ...at(number), total: goal.chapters, next: Array.from({ length: Math.min(BATCH, goal.chapters - number + 1) }, (_, i) => at(number + i)) };
}
type Spot = Pick<Awaited<ReturnType<typeof quizSpot>>, "key">;

const quizOf = async (db: Db, key: string) => (await db.select().from(bookQuiz).where(eq(bookQuiz.key, key)))[0] ?? null;
/** Mudar o nome dos capítulos na meta não perde o que já foi respondido. */
const sameSpot = (key: string) => (chapterOf(key) ? or(eq(quizResult.key, key), like(quizResult.key, `${key.split(":").slice(0, 2).join(":")}:${chapterOf(key)}de%`))! : eq(quizResult.key, key));
const resultOf = async (db: Db, key: string, userId: string) =>
  (await db.select().from(quizResult).where(and(eq(quizResult.userId, userId), sameSpot(key))).limit(1))[0] ?? null;

export type QuizView =
  /** Ainda não existe: a pessoa escolhe como criar. */
  | { state: "new" }
  | { state: "unknown" }
  /** Eu escrevi as perguntas, então não respondo. */
  | { state: "mine"; answered: number; questions: QuizQuestion[] }
  | { state: "open"; questions: { text: string; options: string[] }[] }
  /** Sem passar no capítulo, a resposta certa continua escondida (answer null), e dá para tentar de novo. */
  | { state: "done"; passed: boolean; right: number; total: number; questions: { text: string; options: string[]; voided?: boolean; answer: number | null; mine: number | null }[] };

export async function getQuiz(db: Db, userId: string, { key }: Spot): Promise<QuizView> {
  const result = await resultOf(db, key, userId);
  const quiz = await quizOf(db, result?.key ?? key);
  if (!quiz) return { state: "new" };
  if (!quiz.questions.length) return { state: Date.now() - quiz.createdAt.getTime() > TRY_AGAIN ? "new" : "unknown" };
  if (quiz.createdBy === userId) return { state: "mine", answered: await db.$count(quizResult, eq(quizResult.key, quiz.key)), questions: quiz.questions };
  if (!result) return { state: "open", questions: quiz.questions.map(({ text, options }) => ({ text, options })) };
  const good = !chapterOf(key) || passed(quiz.questions, result.answers);
  return {
    state: "done",
    passed: good,
    right: rightOf(quiz.questions, result.answers),
    total: quiz.questions.filter((q) => !q.voided).length,
    questions: quiz.questions.map((q, i) => {
      const mine = result.answers[i] ?? null;
      return { ...q, mine, answer: good || mine === q.answer ? q.answer : null };
    }),
  };
}

/** As chaves que ainda precisam de perguntas. */
export async function missingQuizzes(db: Db, keys: string[]) {
  const rows = await db.select().from(bookQuiz).where(inArray(bookQuiz.key, keys));
  const ready = new Set(rows.filter((r) => r.questions.length || Date.now() - r.createdAt.getTime() < TRY_AGAIN).map((r) => r.key));
  return keys.filter((k) => !ready.has(k));
}

/** Guarda as perguntas. Se duas pessoas pediram juntas, ficam as da primeira. */
export async function keepQuiz(db: Db, key: string, questions: QuizQuestion[]) {
  await db
    .insert(bookQuiz)
    .values({ key, questions })
    .onConflictDoUpdate({ target: bookQuiz.key, set: { questions, createdAt: new Date() }, setWhere: sql`${bookQuiz.questions} = '[]'::jsonb` });
}

/** Quem já leu cria as perguntas, à mão ou com outra IA. Se já houver um quiz, fica o que está lá. */
export async function writeQuiz(db: Db, userId: string, bookId: string, list: unknown, number = 0) {
  const { key } = await quizSpot(db, userId, bookId, number);
  const questions = enough(cleanList(list));
  if (!questions.length || questions.length !== (list as unknown[]).length) throw new UserError("Escreva de 3 a 5 perguntas, cada uma com quatro respostas diferentes.");
  const saved = await db
    .insert(bookQuiz)
    .values({ key, questions, createdBy: userId })
    .onConflictDoUpdate({ target: bookQuiz.key, set: { questions, createdBy: userId, createdAt: new Date() }, setWhere: sql`${bookQuiz.questions} = '[]'::jsonb` })
    .returning({ key: bookQuiz.key });
  if (!saved.length) throw new UserError("Este quiz já tem perguntas. Recarregue a tela.");
}

/** Só dá para apagar enquanto ninguém respondeu. */
export async function removeQuiz(db: Db, userId: string, bookId: string, number = 0) {
  const { key } = await quizSpot(db, userId, bookId, number);
  const gone = await db
    .update(bookQuiz)
    .set({ questions: [], createdBy: null, createdAt: new Date() })
    .where(and(eq(bookQuiz.key, key), eq(bookQuiz.createdBy, userId), sql`not exists (select 1 from ${quizResult} r where r.key = ${bookQuiz.key})`))
    .returning({ key: bookQuiz.key });
  if (!gone.length) throw new UserError("Alguém já respondeu, então as perguntas ficam.");
}

export async function answerQuiz(db: Db, userId: string, bookId: string, answers: number[], number = 0) {
  const { key } = await quizSpot(db, userId, bookId, number);
  const old = await resultOf(db, key, userId);
  const quiz = await quizOf(db, old?.key ?? key);
  if (!quiz?.questions.length) throw new UserError("Esse quiz não existe mais. Recarregue a tela.");
  if (quiz.createdBy === userId) throw new UserError("Você criou estas perguntas, então não responde a elas.");
  if (answers.length !== quiz.questions.length || answers.some((a) => !Number.isInteger(a) || a < 0 || a > 3)) throw new UserError("Responda todas as perguntas.");
  if (old && (!number || passed(quiz.questions, old.answers))) return;
  const values = { answers, day: today() };
  const insert = db.insert(quizResult).values({ key: quiz.key, userId, ...values });
  await (number ? insert.onConflictDoUpdate({ target: [quizResult.key, quizResult.userId], set: values }) : insert.onConflictDoNothing());
}

/** Quem já respondeu avisa que a pergunta está errada, e ela deixa de contar para todos. */
export async function voidQuestion(db: Db, userId: string, bookId: string, index: number, number = 0) {
  const { key } = await quizSpot(db, userId, bookId, number);
  const result = await resultOf(db, key, userId);
  if (!result) throw new UserError("Responda ao quiz primeiro.");
  await db.transaction(async (tx) => {
    const [quiz] = await tx.select().from(bookQuiz).where(eq(bookQuiz.key, result.key)).for("update");
    if (!quiz?.questions[index]) throw new UserError("Pergunta não encontrada.");
    await tx.update(bookQuiz).set({ questions: quiz.questions.map((q, i) => (i === index ? { ...q, voided: true } : q)) }).where(eq(bookQuiz.key, result.key));
  });
}

/** Tudo o que respondi de uma obra: o quiz do livro e os dos capítulos. */
export const ofWork = (work: Work) => or(eq(quizResult.key, quizKey(work)), like(quizResult.key, `${quizKey(work)}:%`))!;

// ---- Trilha e platina ----

type Trail = Work & { chapters: number; names: string[]; done: number };
export type Answered = { key: string; answers: number[]; questions: QuizQuestion[] };

/** Os quizzes que uma pessoa respondeu. */
export const answeredBy = (db: Db, ids: string[]): Promise<(Answered & { userId: string })[]> =>
  db
    .select({ userId: quizResult.userId, key: quizResult.key, answers: quizResult.answers, questions: bookQuiz.questions })
    .from(quizResult)
    .innerJoin(bookQuiz, eq(bookQuiz.key, quizResult.key))
    .where(inArray(quizResult.userId, ids));

/** Os quizzes que não seguram a platina: os que ninguém criou, porque a IA não conhece o livro, e os que a própria pessoa escreveu. */
async function freeKeys(db: Db, ids: string[]) {
  const rows = await db
    .select({ key: bookQuiz.key, by: bookQuiz.createdBy })
    .from(bookQuiz)
    .where(or(sql`${bookQuiz.questions} = '[]'::jsonb`, inArray(bookQuiz.createdBy, ids)));
  return (userId: string) => new Map(rows.filter((r) => r.by === null || r.by === userId).map((r) => [r.key, r.by ? ("mine" as const) : ("unknown" as const)]));
}

/**
 * Como estão os quizzes de um livro com trilha.
 * Platina: livro lido, todos os capítulos lidos, o quiz de cada um passado e o do livro respondido.
 */
export function trailQuizzes(trail: Trail, answered: Answered[], free: Map<string, "mine" | "unknown">, read: boolean) {
  const work = quizKey(trail);
  const mine = answered.filter((a) => a.key === work || a.key.startsWith(`${work}:`));
  const chapters = Array.from({ length: trail.chapters }, (_, i) => {
    const number = i + 1;
    const found = mine.find((a) => chapterOf(a.key) === number);
    if (found) return passed(found.questions, found.answers) ? "passed" : "again";
    return free.get(chapterKey(trail, { number, name: trail.names[i] ?? "" }, trail.chapters)) ?? "open";
  });
  const settled = (state: string) => state !== "again" && state !== "open";
  const final = mine.some((a) => a.key === work) ? "passed" : (free.get(work) ?? "open");
  return {
    chapters,
    final,
    platinum: read && trail.chapters > 0 && trail.done >= trail.chapters && settled(final) && chapters.every(settled) && [final, ...chapters].includes("passed"),
  };
}

export const quizProgress = async (db: Db, userId: string, trail: Trail, read: boolean) => {
  const [answered, free] = await Promise.all([answeredBy(db, [userId]), freeKeys(db, [userId])]);
  return trailQuizzes(trail, answered, free(userId), read);
};

/** Quantos livros cada pessoa platinou. read diz os títulos que ela já leu. */
export async function platinums(db: Db, answered: (Answered & { userId: string })[], read: (userId: string) => Set<string>) {
  const ids = [...new Set(answered.map((a) => a.userId))];
  if (!ids.length) return [];
  const since = sql<number>`coalesce((select sum(c.chapters) from ${checkin} c where c.user_id = ${readingGoal.userId} and c.book_id = ${readingGoal.bookId} and c.created_at >= ${readingGoal.createdAt}), 0)`.mapWith(Number);
  const [goals, free] = await Promise.all([
    db
      .select({ goal: readingGoal, since, title: book.title, author: book.author })
      .from(readingGoal)
      .innerJoin(book, eq(book.id, readingGoal.bookId))
      .where(and(inArray(readingGoal.userId, ids), sql`${readingGoal.chapters} > 0`)),
    freeKeys(db, ids),
  ]);
  const won = goals.flatMap(({ goal, since, title, author }) => {
    const mine = answered.filter((a) => a.userId === goal.userId);
    const trail = { title, author, chapters: goal.chapters, names: goal.names, done: goal.before + since };
    return trailQuizzes(trail, mine, free(goal.userId), read(goal.userId).has(titleKey(title))).platinum ? [`${goal.userId} ${quizKey(trail)}`] : [];
  });
  return [...new Set(won)].map((w) => w.split(" ")[0]!);
}
