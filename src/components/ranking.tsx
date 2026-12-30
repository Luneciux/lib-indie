import type { Metric, Player, Score } from "@/lib/checkins";
import { rank } from "@/lib/ranking";
import { Avatar } from "./avatar";
import { Medal } from "./medal";
import { Sheet } from "./sheet";

type Props = { me: string; scores: (Score & Player & { /** De onde vieram os pontos. */ detail?: string })[]; metric: Metric; one: string; many: string };

/** Quem leu mais, com uma barra que compara cada um com o primeiro. */
export function Ranking({ me, scores, metric, one, many }: Props) {
  const rows = rank(scores, metric);
  const top = Math.max(1, rows[0]?.points ?? 0);
  return (
    <ol className="ranking">
      {rows.map((p) => (
        <li key={p.id} className={p.id === me ? "me" : undefined}>
          <span className={p.points && p.place <= 3 ? `place p${p.place}` : "place"}>{p.points ? p.place : "–"}</span>
          <Avatar name={p.name} image={p.image} />
          <span className="who">
            <b>{p.id === me ? "Você" : p.name}</b>
            <small>
              {p.points.toLocaleString("pt-BR")} {p.points === 1 ? one : many}, nível {p.level}
            </small>
            {p.detail && <small>{p.detail}</small>}
            <i style={{ width: `${(p.points / top) * 100}%` }} />
          </span>
          {p.badges.length > 0 && (
            <Sheet
              title={p.id === me ? "Suas badges" : `Badges de ${p.name}`}
              triggerClass="medals"
              triggerLabel={`Ver as badges de ${p.name}`}
              trigger={p.badges.slice(0, 3).map((b) => (
                <Medal key={b.key} icon={b.icon} tone={b.tone} />
              ))}
            >
              <ul className="badge-grid">
                {p.badges.map((b) => (
                  <li key={b.key}>
                    <Medal icon={b.icon} tone={b.tone} />
                    <b>{b.name}</b>
                    <small>{b.why}</small>
                  </li>
                ))}
              </ul>
            </Sheet>
          )}
        </li>
      ))}
    </ol>
  );
}
