"use client";

import type { Metric, Player, Score } from "@/lib/checkins";
import { Ranking } from "./ranking";
import { useKept } from "./way-back";

type Option = { id: Metric; label: string; one: string; many: string; about: string };

/** O ranking do mês. A pessoa troca o que vale ponto sem sair da tela. */
export function MonthRanking({ me, scores, metrics }: { me: string; scores: (Score & Player)[]; metrics: readonly Option[] }) {
  const [id, setId] = useKept<Metric>("ranking", "pontos");
  const metric = metrics.find((m) => m.id === id)!;
  return (
    <>
      <div className="chips wrap" role="group" aria-label="O que vale ponto">
        {metrics.map((m) => (
          <button key={m.id} type="button" aria-pressed={m.id === id} onClick={() => setId(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <Ranking me={me} scores={scores} metric={id} one={metric.one} many={metric.many} />
      <p className="hint">{metric.about}.</p>
    </>
  );
}
