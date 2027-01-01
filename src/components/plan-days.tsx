"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import type { DayState, PlanDays } from "@/lib/plan-progress";

const SAYS: Record<DayState, string> = { cumprido: "cumprido", falhou: "não cumprido", descanso: "descanso", hoje: "falta ler hoje", fora: "fora do plano" };
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A sequência do Início. Para quem tem planos, abre e mostra em quantos dias cada um foi cumprido. */
export function StreakFold({ title, status, days, children }: { title: string; status: string; days: PlanDays[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" className="today-streak" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <b>
          {title}
          <svg className="arrow" viewBox="0 0 24 24" aria-hidden>
            <path d="M5 9l7 7 7-7" />
          </svg>
        </b>
        <small>{status}</small>
      </button>
      {children}
      <div id={id} className="plan-days" hidden={!open}>
        <h3>Dias cumpridos nos planos</h3>
        {days.length > 0 ? (
          <ul>
            {days.map((p) => (
              <li key={p.id}>
                <Link href={`/planos/${p.id}`}>
                  <b>{p.name}</b>
                  <span>
                    {p.total > 0 ? (
                      <>
                        <b>{p.met}</b> de {count(p.total, "dia", "dias")}
                      </>
                    ) : (
                      "Começa a contar hoje"
                    )}
                  </span>
                  <ol aria-label="Últimos sete dias">
                    {p.week.map(({ day, state }) => (
                      <li key={day} className={state}>
                        <span className="sr">
                          {day.slice(8)}: {SAYS[state]}
                        </span>
                      </li>
                    ))}
                  </ol>
                  <small>{p.over ? "Plano terminado" : p.streak > 1 ? `${p.streak} seguidos` : ""}</small>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">Seus planos ainda não começaram.</p>
        )}
        <p className="hint">O dia conta quando você lê tudo o que o plano pediu. Dia de descanso fica de fora.</p>
        <Link href="/leitura" className="link">
          Ver toda a minha leitura
        </Link>
      </div>
    </>
  );
}
