"use client";

import { useEffect, useState } from "react";
import { previewReady } from "@/app/actions";
import type { RouteStop } from "@/lib/bible-ready";
import { formatDay, formatShortDay } from "@/lib/dates";
import type { RouteId } from "@/lib/ready-plans";

type Props = { id: RouteId; startsOn: string; endsOn: string; weekdays: number[]; again: boolean };

const monthOf = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

/** A linha do tempo de um plano pronto: o que se lê em cada mês, ou em cada etapa da história. */
export function ReadyRoute({ id, startsOn, endsOn, weekdays, again }: Props) {
  const asked = JSON.stringify([id, startsOn, endsOn, weekdays, again]);
  const [route, setRoute] = useState<{ asked: string; stops: RouteStop[] | null }>();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let gone = false;
    const [plan, from, to, days, all] = JSON.parse(asked) as [RouteId, string, string, number[], boolean];
    previewReady(plan, { startsOn: from, endsOn: to, weekdays: days, again: all })
      .catch(() => null)
      .then((stops) => !gone && setRoute({ asked, stops }));
    return () => {
      gone = true;
    };
  }, [asked, tries]);

  // Ao mudar uma opção, o roteiro de antes fica na tela até o novo chegar.
  if (!route) return <p className="hint" role="status">Montando o roteiro…</p>;
  if (!route.stops)
    return (
      <div>
        <p className="error" role="alert">Não deu para montar o roteiro.</p>
        <button type="button" className="button quiet small" onClick={() => setTries(tries + 1)}>
          Tentar de novo
        </button>
      </div>
    );
  const folds = route.stops.some((stop) => stop.reads.length > 4);
  if (!route.stops.length) return <p>Você já leu tudo o que está neste plano.</p>;
  return (
    <>
      <p className="hint">Começando em {formatDay(startsOn)}. Dá para mudar as datas mais adiante.</p>
      <ol className="stops route" aria-busy={route.asked !== asked}>
        {route.stops.map((stop, i) => {
          const head = (
            <>
              <b>{stop.title || monthOf(stop.from)}</b>
              {stop.when && <small>{stop.when}</small>}
              {stop.title && <small>{stop.from === stop.to ? `Leia em ${formatShortDay(stop.from)}` : `Leia de ${formatShortDay(stop.from)} a ${formatShortDay(stop.to)}`}</small>}
            </>
          );
          const list = (
            <dl>
              {stop.reads.map((r, n) => (
                <div key={n}>
                  {r.label && <dt>{r.label}</dt>}
                  <dd>{r.text}</dd>
                </div>
              ))}
            </dl>
          );
          return (
            <li key={stop.title || stop.from} className="stop">
              {/* Com muitas partes por parada, só a primeira vem aberta. */}
              {folds ? (
                <details open={i === 0}>
                  <summary>{head}</summary>
                  {list}
                </details>
              ) : (
                <>
                  <span>{head}</span>
                  {list}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
