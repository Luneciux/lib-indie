import { and, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { bookQuiz, quizResult, review, type QuizQuestion } from "@/db/schema";
import { today } from "./dates";
import { getBook, UserError } from "./library";
import { QUIZ_SIZE, rightOf } from "./quiz-score";
import { getCopies, hasRead } from "./reading";
import { titleKey } from "./title";
import { firstAuthor, surname } from "./wiki";

// Um quiz por obra, igual para todo mundo: a IA é chamada uma vez por livro, e não uma vez por pessoa.
// As respostas certas só saem do servidor depois que a pessoa respondeu.

/** A IA que não conhecia o livro ganha outra chance depois disso. */
const TRY_AGAIN = 7 * 86_400_000;

export const quizKey = (book: { title: string; author: string }) => `${titleKey(book.title)}:${surname(firstAuthor(book.author))}`;

/** O livro, se eu já li. Quem avaliou leu. */
export async function quizBook(db: Db, userId: string, bookId: string) {
  const book = await getBook(db, userId, bookId);
  if (!book) throw new UserError("Livro não encontrado.");
  const ids = (await getCopies(db, userId, book)).map((b) => b.id);
  const reviewed = async () => (await db.select({ id: review.bookId }).from(review).where(eq(review.userId, userId))).some((r) => ids.includes(r.id));
  if (!(await hasRead(db, userId, ids)) && !(await reviewed())) throw new UserError("O quiz abre quando você marcar o livro como lido.");
  return book;
}

const quizOf = async (db: Db, key: string) => (await db.select().from(bookQuiz).where(eq(bookQuiz.key, key)))[0] ?? null;
const resultOf = async (db: Db, key: string, userId: string) =>
  (await db.select().from(quizResult).where(and(eq(quizResult.key, key), eq(quizResult.userId, userId))))[0] ?? null;

export type QuizView =
  /** Ainda não existe: a tela pede para a IA criar. */
  | { state: "new" }
  | { state: "unknown" }
  | { state: "open"; questions: { text: string; options: string[] }[] }
  | { state: "done"; right: number; total: number; questions: (QuizQuestion & { mine: number | null })[] };

export async function getQuiz(db: Db, userId: string, book: { title: string; author: string }): Promise<QuizView> {
  const key = quizKey(book);
  const [quiz, result] = await Promise.all([quizOf(db, key), resultOf(db, key, userId)]);
  if (!quiz) return { state: "new" };
  if (!quiz.questions.length) return { state: Date.now() - quiz.createdAt.getTime() > TRY_AGAIN ? "new" : "unknown" };
  if (!result) return { state: "open", questions: quiz.questions.map(({ text, options }) => ({ text, options })) };
  return {
    state: "done",
    right: rightOf(quiz.questions, result.answers),
    total: quiz.questions.filter((q) => !q.voided).length,
    questions: quiz.questions.map((q, i) => ({ ...q, mine: result.answers[i] ?? null })),
  };
}

/** Guarda as perguntas. Se duas pessoas pediram juntas, ficam as da primeira. */
export async function keepQuiz(db: Db, book: { title: string; author: string }, questions: QuizQuestion[]) {
  const key = quizKey(book);
  const old = await quizOf(db, key);
  if (old?.questions.length) return;
  if (old) await db.update(bookQuiz).set({ questions, createdAt: new Date() }).where(and(eq(bookQuiz.key, key), eq(bookQuiz.createdAt, old.createdAt)));
  else await db.insert(bookQuiz).values({ key, questions }).onConflictDoNothing();
}

export async function answerQuiz(db: Db, userId: string, bookId: string, answers: number[]) {
  const key = quizKey(await quizBook(db, userId, bookId));
  const quiz = await quizOf(db, key);
  if (!quiz?.questions.length) throw new UserError("Esse quiz não existe mais. Recarregue a tela.");
  if (answers.length !== quiz.questions.length || answers.length > QUIZ_SIZE || answers.some((a) => !Number.isInteger(a) || a < 0 || a > 3)) throw new UserError("Responda todas as perguntas.");
  await db.insert(quizResult).values({ key, userId, answers, day: today() }).onConflictDoNothing();
}

/** Quem já respondeu avisa que a pergunta está errada, e ela deixa de contar para todos. */
export async function voidQuestion(db: Db, userId: string, bookId: string, index: number) {
  const key = quizKey(await quizBook(db, userId, bookId));
  if (!(await resultOf(db, key, userId))) throw new UserError("Responda ao quiz primeiro.");
  await db.transaction(async (tx) => {
    const [quiz] = await tx.select().from(bookQuiz).where(eq(bookQuiz.key, key)).for("update");
    if (!quiz?.questions[index]) throw new UserError("Pergunta não encontrada.");
    await tx.update(bookQuiz).set({ questions: quiz.questions.map((q, i) => (i === index ? { ...q, voided: true } : q)) }).where(eq(bookQuiz.key, key));
  });
}
