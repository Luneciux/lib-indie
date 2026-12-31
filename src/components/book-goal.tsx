import Link from "next/link";
import { goalText, UNITS, type Goal } from "@/lib/goals";
import { GoalForm } from "./goal-form";
import { MiniTrail } from "./mini-trail";
import { Sheet } from "./sheet";

const units = UNITS.map(({ id, label, many, start, max }) => ({ id, label, many, start, max }));

/** O que é uma meta, para quem ainda não tem: um exemplo que não dá para confundir com o progresso da pessoa. */
export const GoalExample = () => (
  <figure className="goal-example">
    <figcaption>Exemplo</figcaption>
    <MiniTrail chapters={12} done={2} />
    <b>1 capítulo por dia</b>
    <small>Cada capítulo lido acende uma parada do caminho.</small>
  </figure>
);

/** A meta do livro, dentro da página dele. Sem meta, mostra um exemplo e cria ali mesmo. */
export function BookGoal({ bookId, goal, reading }: { bookId: string; goal: Goal | undefined; reading: boolean }) {
  if (!goal)
    return (
      <section className="card book-goal">
        <h2>Meta de leitura</h2>
        <p>Escolha quanto ler por dia, em capítulos, páginas ou minutos, e o app acompanha com você.</p>
        <GoalExample />
        <Sheet title="Criar meta" trigger="Criar meta para este livro" triggerClass="button quiet">
          <GoalForm bookId={bookId} units={units} />
          {!reading && <p className="hint">O livro entra em Estou lendo.</p>}
        </Sheet>
      </section>
    );
  return (
    <section className="card book-goal">
      <h2>Meta de leitura</h2>
      {goal.chapters > 0 && <MiniTrail chapters={goal.chapters} done={goal.done} />}
      <div>
        <progress max={goal.perDay} value={Math.min(goal.today, goal.perDay)} aria-label="Meta de hoje" />
        <b>{goalText(goal)}</b>
        {goal.chapters > 0 && (
          <small>
            {goal.done} de {goal.chapters} capítulos lidos
          </small>
        )}
      </div>
      <Link href={`/leitura/meta/${goal.bookId}`} className="button quiet">
        {goal.chapters > 0 ? "Abrir os capítulos" : "Abrir a meta"}
      </Link>
    </section>
  );
}
