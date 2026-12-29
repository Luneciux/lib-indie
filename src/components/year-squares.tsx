"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ReadDay } from "@/lib/checkins";
import { formatDay } from "@/lib/dates";
import { strength, yearWeeks } from "@/lib/squares";

const monthOf = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");
const some = (n: number, one: string, many: string) => (n > 0 ? [`${n} ${n === 1 ? one : many}`] : []);

/** Um quadradinho por dia do último ano, mais forte quanto mais li. */
export function YearSquares({ today, days }: { today: string; days: ReadDay[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState(today);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const weeks = yearWeeks(today);
  const total = weeks.flat().filter((d) => byDay.has(d)).length;
  const chosen = byDay.get(picked);
  // Começa em hoje, que fica no fim.
  useLayoutEffect(() => {
    box.current?.scrollTo({ left: box.current.scrollWidth });
  }, []);
  return (
    <section className="card">
      <h2>
        {total} {total === 1 ? "dia lido" : "dias lidos"} no último ano
      </h2>
      <div className="year" ref={box} role="img" aria-label={`${total} dias com leitura no último ano`} onClick={(e) => (e.target as HTMLElement).dataset.day && setPicked((e.target as HTMLElement).dataset.day!)}>
        {weeks.map((week, i) => {
          // O nome do mês fica na semana em que ele começa.
          const first = week.find((d) => d.endsWith("-01"));
          return (
            <div key={week[0]}>
              <small>{first && i < 51 ? monthOf(first) : ""}</small>
              {week.map((day) => (
                <i key={day} className="square" data-day={day} data-level={strength(byDay.get(day))} data-today={day === today || undefined} data-picked={day === picked || undefined} />
              ))}
            </div>
          );
        })}
      </div>
      <div className="year-foot">
        <p aria-live="polite">
          <b>{picked === today ? "Hoje" : formatDay(picked)}</b>{" "}
          {chosen
            ? [...some(chosen.chapters, "capítulo", "capítulos"), ...some(chosen.minutes, "minuto", "minutos"), ...some(chosen.pages, "página", "páginas"), ...(chosen.goalMet ? ["meta batida"] : [])].join(", ") || "leu"
            : "sem leitura"}
        </p>
        <span aria-hidden>
          Menos
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} className="square" data-level={n} />
          ))}
          Mais
        </span>
      </div>
    </section>
  );
}
