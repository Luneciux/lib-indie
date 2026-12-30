"use client";

import Link from "next/link";
import { useState } from "react";
import type { LogRow } from "@/lib/checkins";
import { formatDay } from "@/lib/dates";
import { Cover } from "./cover";

const STEP = 15;

/** Os check-ins e os livros que deram ponto na disputa, do mais novo para o mais antigo. */
export function ChallengeLog({ me, people, rows, one, many }: { me: string; people: { id: string; name: string }[]; rows: LogRow[]; one: string; many: string }) {
  const [who, setWho] = useState("");
  const [most, setMost] = useState(STEP);
  const all = rows.filter((r) => !who || r.who === who);
  const shown = all.slice(0, most);
  const days = [...new Set(shown.map((r) => r.day))];
  const nameOf = (id: string) => (id === me ? "Você" : (people.find((p) => p.id === id)?.name.split(" ")[0] ?? ""));
  return (
    <section className="card challenge-log" id="historico">
      <h2>Histórico dos pontos</h2>
      {rows.length > 0 && people.length > 1 && (
        <div className="chips wrap" role="group" aria-label="De quem">
          {[{ id: "" }, ...people].map(({ id }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === who}
              onClick={() => {
                setWho(id);
                setMost(STEP);
              }}
            >
              {id ? nameOf(id) : "Todos"}
            </button>
          ))}
        </div>
      )}
      {all.length === 0 && <p className="hint">Os check-ins e os livros que valem ponto aparecem aqui.</p>}
      {days.map((day) => (
        <div key={day}>
          <h3>{formatDay(day)}</h3>
          <ul>
            {shown
              .filter((r) => r.day === day)
              .map((r) => (
                <li key={r.key}>
                  {r.book ? (
                    <Cover title={r.book.title} author={r.book.author} url={r.book.coverUrl} />
                  ) : (
                    <i aria-hidden>
                      <svg viewBox="0 0 24 24">
                        <path d="M4 5.5C7 4 10 4.5 12 6c2-1.5 5-2 8-.5v13c-3-1.5-6-1-8 .5-2-1.5-5-2-8-.5zM12 6v13" />
                      </svg>
                    </i>
                  )}
                  <span>
                    {r.book?.href ? <Link href={r.book.href}>{r.title}</Link> : <b>{r.title}</b>}
                    <small>
                      {!who && `${nameOf(r.who)}: `}
                      {r.parts}
                    </small>
                  </span>
                  <strong aria-label={`${r.points} ${r.points === 1 ? one : many}`}>+{r.points.toLocaleString("pt-BR")}</strong>
                </li>
              ))}
          </ul>
        </div>
      ))}
      {all.length > most && (
        <button type="button" className="button quiet" onClick={() => setMost(most + STEP)}>
          Mostrar mais
        </button>
      )}
    </section>
  );
}
