import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { finishReading, removeGoal } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ChapterNode } from "@/components/chapter-node";
import { Cover } from "@/components/cover";
import { GoalForm } from "@/components/goal-form";
import { Medal } from "@/components/medal";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { BADGES } from "@/lib/badges";
import { addDays, formatDay, today } from "@/lib/dates";
import { getGoal, goalText, UNITS } from "@/lib/goals";
import { getBook } from "@/lib/library";
import { quizProgress } from "@/lib/quiz";
import { getCopies, hasRead } from "@/lib/reading";
import { requireUser } from "@/lib/session";

const PLATINUM = (({ icon, tone }) => ({ icon, tone }))(BADGES.find((b) => b.id === "platina")!);

/** O desvio de cada capítulo para o lado, que faz a trilha serpentear. */
const BEND = [0, 1, 2, 3, 2, 1];

export default async function Meta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/leitura/meta/${id}`);
  const book = await getBook(getDb(), user.id, id);
  if (!book) notFound();
  const goal = await getGoal(getDb(), user.id, id);
  const units = UNITS.map(({ id, label, many, start, max }) => ({ id, label, many, start, max }));

  if (!goal)
    return (
      <Screen block back="/planos" title={book.title} tagline="Quanto você quer ler por dia?">
        <section className="card goal-new">
          <GoalForm bookId={id} units={units} />
        </section>
      </Screen>
    );

  const { chapters, done, perDay } = goal;
  const copies = (await getCopies(getDb(), user.id, book)).map((b) => b.id);
  const read = await hasRead(getDb(), user.id, copies);
  const quiz = await quizProgress(getDb(), user.id, goal, read);
  const settled = [...quiz.chapters, quiz.final].filter((s) => s !== "open" && s !== "again").length;
  const pending = quiz.chapters.slice(0, done).flatMap((s, i) => (s === "open" || s === "again" ? [i + 1] : []));
  const left = chapters - done;
  const forToday = goal.unit === "capitulos" ? Math.max(0, perDay - goal.today) : 0;
  // Com o que falta para hoje, a conta do fim começa hoje. Com a meta batida, amanhã.
  const days = goal.unit === "capitulos" && left > 0 ? Math.ceil(Math.max(0, left - forToday) / perDay) : 0;
  return (
    <Screen
      block
      back="/planos"
      title={book.title}
      tagline={goalText(goal)}
      menu={
        <Sheet
          title="Meta de leitura"
          trigger={<Dots />}
          triggerLabel="Opções da meta"
          items={[
            { label: "Mudar a meta", panel: <GoalForm bookId={id} units={units} current={goal} /> },
            { label: "Página do livro", href: `/livro/${id}` },
            {
              label: "Apagar a meta",
              danger: true,
              panel: (
                <>
                  <p>Os capítulos marcados somem. Os seus check-ins e a sequência continuam.</p>
                  <ActionForm action={removeGoal} submit="Apagar a meta" pendingLabel="Apagando…" tone="danger" hidden={{ bookId: id }} />
                </>
              ),
            },
          ]}
        />
      }
    >
      <section className="card goal-top">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <div>
          <progress max={perDay} value={Math.min(goal.today, perDay)} aria-label="Meta de hoje" />
          <b>{goalText(goal)}</b>
          {chapters > 0 && (
            <small>
              {done} de {chapters} capítulos lidos
              {left > 0 && days >= 0 && goal.unit === "capitulos" && `. Nesse ritmo, termina em ${formatDay(addDays(today(), days))}`}
            </small>
          )}
          <Link href={`/leitura/foco?livro=${id}`} className="button quiet small">
            Ler com o timer
          </Link>
        </div>
      </section>
      {chapters > 0 && left === 0 && goal.open && (
        <section className="card winner">
          <h2>Você leu todos os capítulos</h2>
          <ActionForm action={finishReading} submit="Terminei o livro" pendingLabel="Um instante…" tone="quiet" hidden={{ bookId: id }} />
        </section>
      )}
      {chapters > 0 &&
        (quiz.platinum ? (
          <section className="card platinum">
            <Medal {...PLATINUM} />
            <h2>Livro platinado</h2>
            <p>Você leu tudo e passou em todos os quizzes.</p>
          </section>
        ) : (
          <section className="card quiz-card">
            <Medal {...PLATINUM} level={0} />
            <div>
              <h2>Rumo à platina</h2>
              <progress max={chapters + 1} value={settled} aria-label="Quizzes resolvidos" />
              <small>
                {settled} de {chapters + 1} quizzes: um por capítulo e o do livro. Responda a cada capítulo ou deixe tudo para o final.
              </small>
              {pending.length > 0 ? (
                <Link href={`/leitura/quiz/${id}?capitulo=${pending[0]}`} className="button quiet small">
                  {pending.length === 1 ? `Quiz do capítulo ${pending[0]}` : `Responder ${pending.length} quizzes`}
                </Link>
              ) : (
                read &&
                quiz.final === "open" && (
                  <Link href={`/leitura/quiz/${id}`} className="button quiet small">
                    Quiz do livro
                  </Link>
                )
              )}
            </div>
          </section>
        ))}
      {chapters > 0 && (
        <ol className="trail">
          {Array.from({ length: chapters }, (_, i) => (
            <li key={i} style={{ "--bend": BEND[i % BEND.length] } as CSSProperties}>
              <ChapterNode
                bookId={id}
                number={i + 1}
                name={goal.names[i] ?? `Capítulo ${i + 1}`}
                count={i + 1 - done}
                quiz={quiz.chapters[i]!}
                state={i < done ? "done" : i === done ? "next" : i < done + forToday ? "today" : "later"}
              />
            </li>
          ))}
        </ol>
      )}
    </Screen>
  );
}
