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
            <Tiers badge={b} name={name} />
          </Sheet>
        </li>
      ))}
    </ul>
  );
}

/** As que a pessoa ainda não começou: só o desenho, em pouco espaço. Tocar mostra como ganhar. */
export function BadgesToWin({ badges }: { badges: Badge[] }) {
  if (!badges.length) return null;
  return (
    <div className="to-win">
      <h3>Para conquistar</h3>
      <ul>
        {badges.map((b) => (
          <li key={b.id}>
            <Sheet title={b.label} triggerClass="to-win-one" triggerLabel={`${b.label}. ${b.about}`} trigger={<Medal icon={b.icon} tone={b.tone} level={0} />}>
              <Tiers badge={b} />
            </Sheet>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tiers({ badge: b, name }: { badge: Badge; name?: string }) {
  return (
    <>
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
    </>
  );
}
