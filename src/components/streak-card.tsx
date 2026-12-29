import Link from "next/link";
import type { getWeek } from "@/lib/checkins";
import { goalText, type Goal } from "@/lib/goals";
import { CheckinForm } from "./checkin-form";
import { Cover } from "./cover";
import { FocusLink } from "./focus-link";
import { Sheet } from "./sheet";

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "narrow", timeZone: "UTC" });

type Props = { me: string; week: Awaited<ReturnType<typeof getWeek>>; books: { id: string; title: string }[]; goals: Goal[]; /** Mostra o caminho para a tela de leitura. */ link?: boolean };

/** A sequência, a semana e os dois jeitos de registrar leitura. */
export function StreakCard({ me, week, books, goals, link }: Props) {
  const { streak } = week;
  return (
    <section className="card streak">
      <div className="streak-top">
        <p className="big-score">{streak}</p>
        <p>
          <b>{streak === 1 ? "dia seguido lendo" : "dias seguidos lendo"}</b>
          <small>{week.today ? "Hoje já está marcado" : streak ? "Leia hoje para não perder" : "Faça check-in para começar"}</small>
        </p>
        {link && <Link href="/leitura">Ranking</Link>}
      </div>
      <ol className="week" aria-label="Últimos sete dias">
        {week.days.map(({ day, read }) => (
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
        <Sheet title="Check-in de leitura" trigger={week.today ? "Outro check-in" : "Fazer check-in"} triggerClass="button main">
          <CheckinForm books={books.map((b) => ({ ...b, chapters: goals.some((g) => g.bookId === b.id && g.chapters > 0) }))} />
        </Sheet>
      </div>
    </section>
  );
}
