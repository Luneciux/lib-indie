import Link from "next/link";
import type { getWeek } from "@/lib/checkins";
import { goalText, type Goal } from "@/lib/goals";
import { CheckinForm } from "./checkin-form";
import { Cover } from "./cover";
import { FocusLink } from "./focus-link";
import { Sheet } from "./sheet";

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "narrow", timeZone: "UTC" });

/** Os últimos sete dias, com os lidos acesos. */
export const Week = ({ days }: { days: { day: string; read: boolean }[] }) => (
  <ol className="week" aria-label="Últimos sete dias">
    {days.map(({ day, read }) => (
      <li key={day} className={read ? "read" : undefined}>
        <span aria-hidden>{weekday(day)}</span>
        <i>
          {read && (
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          )}
          <span className="sr">
            {day.slice(8)}: {read ? "leu" : "não leu"}
          </span>
        </i>
      </li>
    ))}
  </ol>
);

type Props = { me: string; week: Awaited<ReturnType<typeof getWeek>>; books: { id: string; title: string }[]; goals: Goal[] };

/** A sequência, a semana e os dois jeitos de registrar leitura. */
export function StreakCard({ me, week, books, goals }: Props) {
  const { streak } = week;
  return (
    <section className="card streak">
      <div className="streak-top">
        <p className="big-score">{streak}</p>
        <p>
          <b>{streak === 1 ? "dia seguido lendo" : "dias seguidos lendo"}</b>
          <small>{week.today ? "Hoje já está marcado" : streak ? "Leia hoje para não perder" : "Marque hoje para começar"}</small>
        </p>
      </div>
      <Week days={week.days} />
      {goals.length > 0 && (
        <ul className="goals">
          {goals.map((g) => (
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
      <div className="answers">
        <FocusLink me={me} />
        <Sheet title="Li hoje" trigger={week.today ? "Marcar mais" : "Li hoje"} triggerClass={week.today ? "button quiet" : "button main"}>
          <CheckinForm books={books.map((b) => ({ ...b, chapters: goals.some((g) => g.bookId === b.id && g.chapters > 0) }))} />
        </Sheet>
      </div>
    </section>
  );
}
