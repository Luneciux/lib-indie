import Link from "next/link";
import type { getWeek } from "@/lib/checkins";
import { goalText, type Goal } from "@/lib/goals";
import { CheckinForm, type OpenBook } from "./checkin-form";
import { Cover } from "./cover";
import { FocusLink } from "./focus-link";
import { MiniTrail } from "./mini-trail";
import { Sheet } from "./sheet";
import { Week } from "./streak-card";

export type NowBook = { id: string; title: string; author: string; coverUrl: string | null };

type Props = { me: string; week: Awaited<ReturnType<typeof getWeek>>; /** O que estou lendo, com o livro do momento na frente. */ books: NowBook[]; goals: Goal[] };

/** O começo da tela inicial: o livro de agora e o botão de marcar que li. */
export function TodayCard({ me, week, books, goals }: Props) {
  const now = books[0];
  const goal = goals.find((g) => g.bookId === now?.id);
  const others = goals.filter((g) => g !== goal);
  const open: OpenBook[] = books.map((b) => ({ id: b.id, title: b.title, chapters: goals.some((g) => g.bookId === b.id && g.chapters > 0) }));
  const status = week.today ? "Hoje já está marcado" : week.streak ? "Leia hoje para não perder" : "Marque hoje para começar a sequência";
  return (
    <section className="card today">
      {now ? (
        <Link href={`/livro/${now.id}`} className="today-book">
          <Cover title={now.title} author={now.author} url={now.coverUrl} />
          <span>
            <small>Você está lendo</small>
            <b>{now.title}</b>
            <small>{now.author}</small>
            {goal && (
              <>
                <progress max={goal.perDay} value={Math.min(goal.today, goal.perDay)} aria-label="Meta de hoje" />
                <small>{goalText(goal)}</small>
              </>
            )}
          </span>
        </Link>
      ) : (
        <div className="today-empty">
          <h2>O que você vai ler hoje?</h2>
          <Link href="/listas/estou-lendo">Escolher um livro da estante</Link>
        </div>
      )}
      <div className="answers">
        <FocusLink me={me} bookId={now?.id} />
        <Sheet title="Li hoje" trigger={week.today ? "Marcar mais" : "Li hoje"} triggerClass={week.today ? "button quiet" : "button main"}>
          <CheckinForm books={open} />
        </Sheet>
      </div>
      {goal && goal.chapters > 0 ? (
        <Link href={`/leitura/meta/${goal.bookId}`} className="today-trail">
          <MiniTrail chapters={goal.chapters} done={goal.done} />
          <span>Abrir os capítulos</span>
        </Link>
      ) : (
        now && !goal && (
          <Link href={`/leitura/meta/${now.id}`} className="today-trail">
            <span>Criar uma meta para este livro</span>
          </Link>
        )
      )}
      <Link href="/leitura" className="today-streak">
        <b>{week.streak ? `${week.streak} ${week.streak === 1 ? "dia seguido" : "dias seguidos"}` : "Sua semana"}</b>
        <small>{status}</small>
      </Link>
      <Week days={week.days} />
      {others.length > 0 && (
        <ul className="goals">
          {others.map((g) => (
            <li key={g.bookId}>
              <Link href={`/leitura/meta/${g.bookId}`} className={g.today >= g.perDay ? "met" : undefined}>
                <Cover title={g.title} author={g.author} url={g.coverUrl} />
                <span>
                  <b>{g.title}</b>
                  <progress max={g.perDay} value={Math.min(g.today, g.perDay)} aria-label="Meta de hoje" />
                  <small>{goalText(g)}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
