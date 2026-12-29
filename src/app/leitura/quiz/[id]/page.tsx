import { notFound } from "next/navigation";
import { voidQuestion } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { QuizMaker, QuizRunner } from "@/components/quiz-runner";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getBook, UserError } from "@/lib/library";
import { getQuiz, quizBook } from "@/lib/quiz";
import { requireUser } from "@/lib/session";

/** Cinco perguntas sobre um livro que já li. */
export default async function Quiz({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/leitura/quiz/${id}`);
  const book = await getBook(getDb(), user.id, id);
  if (!book) notFound();
  const problem = await quizBook(getDb(), user.id, id).then(
    () => null,
    (error: unknown) => {
      if (error instanceof UserError) return error.message;
      throw error;
    },
  );
  const quiz = problem ? null : await getQuiz(getDb(), user.id, book);
  return (
    <Screen block back={`/livro/${id}`} title={book.title} tagline={quiz?.state === "done" ? `${quiz.right} de ${quiz.total} no quiz` : "Quiz do livro"}>
      {problem && <p className="empty">{problem}</p>}
      {quiz?.state === "new" && <QuizMaker bookId={id} />}
      {quiz?.state === "unknown" && <p className="empty">A IA não conhece bem este livro, e preferimos não inventar perguntas.</p>}
      {quiz?.state === "open" && <QuizRunner bookId={id} questions={quiz.questions} />}
      {quiz?.state === "done" && (
        <ol className="quiz-review">
          {quiz.questions.map((q, i) => (
            <li key={i} className="card">
              <h2>{q.text}</h2>
              {q.voided && <p className="hint">Anulada: alguém avisou que está errada. Não conta para ninguém.</p>}
              <ul>
                {q.options.map((o, n) => (
                  <li key={n} className={n === q.answer ? "right" : n === q.mine ? "wrong" : undefined}>
                    {o}
                    {(n === q.answer || n === q.mine) && <small>{[n === q.answer && "certa", n === q.mine && "sua resposta"].filter(Boolean).join(", ")}</small>}
                  </li>
                ))}
              </ul>
              {!q.voided && (
                <Sheet title="Pergunta errada?" trigger="Pergunta errada?" triggerClass="link">
                  <p>A IA também erra. Se a resposta marcada como certa não estiver certa, anule: a pergunta deixa de contar para todos.</p>
                  <ActionForm action={voidQuestion} submit="Anular a pergunta" pendingLabel="Anulando…" hidden={{ bookId: id, question: String(i) }} />
                </Sheet>
              )}
            </li>
          ))}
        </ol>
      )}
    </Screen>
  );
}
