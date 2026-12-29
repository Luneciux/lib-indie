import type { Badge } from "@/lib/badges";
import { Medal } from "./medal";
import { Sheet } from "./sheet";

const amount = (n: number, b: Badge) => `${n.toLocaleString("pt-BR")} ${n === 1 ? b.one : b.many}`;

/** Todas as badges. Tocar em uma mostra os níveis dela. Com name, são as de outra pessoa. */
export function BadgeGrid({ badges, name }: { badges: Badge[]; name?: string }) {
  return (
    <ul className="badges">
      {badges.map((b) => (
        <li key={b.id}>
          <Sheet
            title={b.label}
            triggerClass="badge-tile"
            trigger={
              <>
                <Medal icon={b.icon} tone={b.tone} level={b.level} />
                <b>{b.name ?? b.label}</b>
                {b.next ? <progress max={b.next} value={b.now} aria-label={`${b.now} de ${b.next}`} /> : null}
                <small>{b.next ? `${b.now.toLocaleString("pt-BR")} de ${amount(b.next, b)}` : "Completa"}</small>
              </>
            }
          >
            <p>
              {b.about}. {name ?? "Você"} tem {amount(b.now, b)}.
            </p>
            <ul className="tiers">
              {b.tiers.map((t, i) => (
                <li key={t.goal}>
                  <Medal icon={b.icon} tone={b.tone} level={i < b.level ? i + 1 : 0} />
                  <span>
                    <b>{t.name}</b>
                    <small>{amount(t.goal, b)}</small>
                  </span>
                  {i < b.level && <span className="pill">Ganha</span>}
                </li>
              ))}
            </ul>
          </Sheet>
        </li>
      ))}
    </ul>
  );
}
