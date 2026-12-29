import Link from "next/link";
import { notFound } from "next/navigation";
import { removeQuiz, voidQuestion } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { QuizMaker, QuizRunner } from "@/components/quiz-runner";
import { QuizWriter } from "@/components/quiz-writer";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getGoal } from "@/lib/goals";
import { getBook, UserError } from "@/lib/library";
import { getQuiz, quizProgress, quizSpot, type QuizView } from "@/lib/quiz";
import { requireUser } from "@/lib/session";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ capitulo?: string }> };

/** Perguntas sobre um livro que já li, ou sobre um capítulo da minha trilha. */
export default async function Quiz({ params, searchParams }: Props) {
  const [{ id }, { capitulo }] = await Promise.all([params, searchParams]);
  const chapter = Number(capitulo ?? 0) || 0;
  const user = await requireUser(`/leitura/quiz/${id}${chapter ? `?capitulo=${chapter}` : ""}`);
  const db = getDb();
  const book = await getBook(db, user.id, id);
  if (!book) notFound();
  const [spot, goal] = await Promise.all([
    quizSpot(db, user.id, id, chapter).catch((error: unknown) => {
      if (error instanceof UserError) return error.message;
      throw error;
    }),
    getGoal(db, user.id, id),
  ]);
  const quiz = typeof spot === "string" ? null : await getQuiz(db, user.id, spot);
  // Para responder tudo de uma vez, o próximo capítulo já lido e ainda sem quiz fica a um toque.
  const states = goal?.chapters ? (await quizProgress(db, user.id, goal, false)).chapters : [];
  const next = states.findIndex((s, i) => i + 1 > chapter && i < goal!.done && (s === "open" || s === "again")) + 1;
  const settled = quiz && quiz.state !== "new" && quiz.state !== "open";
  const hidden = { bookId: id, chapter: String(chapter) };
  const name = chapter ? goal?.names[chapter - 1] || `Capítulo ${chapter}` : book.title;
  const what = chapter ? "este capítulo" : "este livro";
  const plain = (done: QuizView & { state: "done" }) => done.questions.map(({ text, options }) => ({ text, options }));
  return (
    <Screen
      block
      back={chapter ? `/leitura/meta/${id}` : `/livro/${id}`}
      title={name}
      tagline={quiz?.state === "done" ? `${quiz.right} de ${quiz.total} no quiz` : chapter ? `Quiz do capítulo, ${book.title}` : "Quiz do livro"}
    >
      {typeof spot === "string" && <p className="empty">{spot}</p>}
      {quiz?.state === "new" && <QuizMaker key={chapter} bookId={id} chapter={chapter} />}
      {quiz?.state === "unknown" && (
        <section className="card">
          <h2>A IA não conhece bem {what}</h2>
          <p>Em vez de inventar, ela deixou em branco. Você já leu, então pode escrever as perguntas para os próximos leitores.</p>
          <Sheet title="Escrever o quiz" trigger="Escrever as perguntas" triggerClass="button main">
            <QuizWriter key={chapter} bookId={id} chapter={chapter} />
          </Sheet>
          <p className="hint">Enquanto não houver quiz, {what} não segura a platina.</p>
        </section>
      )}
      {quiz?.state === "mine" && (
        <section className="card">
          <h2>Você escreveu este quiz</h2>
          <p>{quiz.answered ? (quiz.answered === 1 ? "Uma pessoa já respondeu." : `${quiz.answered} pessoas já responderam.`) : "Ninguém respondeu ainda."} Você não responde às suas perguntas, e elas não seguram a sua platina.</p>
          {!quiz.answered && (
            <Sheet title="Apagar o quiz" trigger="Apagar as perguntas" triggerClass="link">
              <p>As perguntas somem, e você ou outra pessoa pode escrever de novo.</p>
              <ActionForm action={removeQuiz} submit="Apagar as perguntas" pendingLabel="Apagando…" tone="danger" hidden={hidden} />
            </Sheet>
          )}
        </section>
      )}
      {(quiz?.state === "open" || quiz?.state === "done") && (
        <QuizRunner key={`runner-${chapter}`} bookId={id} chapter={chapter} questions={quiz.state === "open" ? quiz.questions : null} again={quiz.state === "done" && !quiz.passed ? plain(quiz) : undefined} />
      )}
      {settled && (next > 0 || (chapter > 0 && goal)) && (
        <div className="quiz-next">
          {next > 0 && (
            <Link href={`/leitura/quiz/${id}?capitulo=${next}`} className={quiz.state === "done" && !quiz.passed ? "button quiet" : "button main"}>
              Quiz do capítulo {next}
            </Link>
          )}
          <Link href={`/leitura/meta/${id}`} className="button quiet">
            Voltar à trilha
          </Link>
        </div>
      )}
      {(quiz?.state === "done" || quiz?.state === "mine") && (
        <ol className="quiz-review">
          {quiz.questions.map((q, i) => {
            const mine = "mine" in q ? q.mine : null;
            return (
              <li key={i} className="card">
                <h2>{q.text}</h2>
                {q.voided && <p className="hint">Anulada: alguém avisou que está errada. Não conta para ninguém.</p>}
                <ul>
                  {q.options.map((o, n) => (
                    <li key={n} className={n === q.answer ? "right" : n === mine ? "wrong" : undefined}>
                      {o}
                      {(n === q.answer || n === mine) && <small>{[n === q.answer && "certa", n === mine && (q.answer === null ? "não é esta" : "sua resposta")].filter(Boolean).join(", ")}</small>}
                    </li>
                  ))}
                </ul>
                {!q.voided && quiz.state === "done" && (
                  <Sheet title="Pergunta errada?" trigger="Pergunta errada?" triggerClass="link">
                    <p>A IA e as pessoas também erram. Se a pergunta não tem resposta certa ou não combina com o livro, anule: ela deixa de contar para todos.</p>
                    <ActionForm action={voidQuestion} submit="Anular a pergunta" pendingLabel="Anulando…" hidden={{ ...hidden, question: String(i) }} />
                  </Sheet>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Screen>
  );
}
