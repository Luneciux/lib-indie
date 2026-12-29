import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { finishReading, removeGoal } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ChapterNode } from "@/components/chapter-node";
import { Cover } from "@/components/cover";
import { GoalForm } from "@/components/goal-form";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { addDays, formatDay, today } from "@/lib/dates";
import { getGoal, goalText, UNITS } from "@/lib/goals";
import { getBook } from "@/lib/library";
import { requireUser } from "@/lib/session";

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
      <Screen block back="/leitura" title={book.title} tagline="Quanto você quer ler por dia?">
        <section className="card goal-new">
          <GoalForm bookId={id} units={units} />
        </section>
      </Screen>
    );

  const { chapters, done, perDay } = goal;
  const left = chapters - done;
  const forToday = goal.unit === "capitulos" ? Math.max(0, perDay - goal.today) : 0;
  // Com o que falta para hoje, a conta do fim começa hoje. Com a meta batida, amanhã.
  const days = goal.unit === "capitulos" && left > 0 ? Math.ceil(Math.max(0, left - forToday) / perDay) : 0;
  return (
    <Screen
      block
      back="/leitura"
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
                  <p>A trilha some. Os seus check-ins e a sequência continuam.</p>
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
      {chapters > 0 && (
        <ol className="trail">
          {Array.from({ length: chapters }, (_, i) => (
            <li key={i} style={{ "--bend": BEND[i % BEND.length] } as CSSProperties}>
              <ChapterNode
                bookId={id}
                number={i + 1}
                name={goal.names[i] ?? `Capítulo ${i + 1}`}
                count={i + 1 - done}
                state={i < done ? "done" : i === done ? "next" : i < done + forToday ? "today" : "later"}
              />
            </li>
          ))}
        </ol>
      )}
    </Screen>
  );
}
