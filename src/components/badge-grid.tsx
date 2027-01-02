import type { ReactNode } from "react";
import type { Badge } from "@/lib/badges";
import Link from "next/link";
import { Medal } from "./medal";
import { Sheet } from "./sheet";

type Tile = Pick<Badge, "id" | "icon" | "tone" | "level" | "now" | "next" | "one" | "many" | "about"> & { /** Como a badge se chama no nível de agora. */ title: string };

export const amount = (n: number, b: Pick<Tile, "one" | "many">) => `${n.toLocaleString("pt-BR")} ${n === 1 ? b.one : b.many}`;

/** Uma badge: o desenho com o nível, o nome e quanto falta. A que ainda não começou conta o que fazer. */
export function BadgeTile({ badge: b, sheet, children }: { badge: Tile; sheet: string; children: ReactNode }) {
  return (
    <Sheet
      title={sheet}
      triggerClass="badge-tile"
      trigger={
        <>
          <Medal icon={b.icon} tone={b.tone} level={b.level} />
          <b>{b.title}</b>
          {b.next ? <progress max={b.next} value={b.now} aria-label={`${b.now} de ${b.next}`} /> : null}
          <small>{!b.next ? "Completa" : b.now ? `${b.now.toLocaleString("pt-BR")} de ${amount(b.next, b)}` : b.about}</small>
        </>
      }
    >
      {children}
    </Sheet>
  );
}

/** Uma das que crescem com a leitura. Tocar mostra os níveis dela. */
export const GrowingTile = ({ badge: b }: { badge: Badge }) => (
  <BadgeTile badge={{ ...b, title: b.name ?? b.label }} sheet={b.label}>
    <p>
      {b.about}. Você tem {amount(b.now, b)}.
    </p>
    <ShareBadge badge={b} />
    <Tiers badge={b} tiers={b.tiers} />
  </BadgeTile>
);

/** A imagem com a foto do momento. Só de badge que a pessoa já tem. */
export const ShareBadge = ({ badge: b, quiet = false }: { badge: Pick<Tile, "id" | "level">; quiet?: boolean }) =>
  b.level > 0 && (
    <Link href={`/perfil/badges/compartilhar?badge=${b.id}`} className={quiet ? "button quiet" : "button main"}>
      Compartilhar no Instagram
    </Link>
  );

export function Tiers({ badge: b, tiers }: { badge: Pick<Tile, "icon" | "tone" | "level" | "one" | "many">; tiers: { goal: number; name: string }[] }) {
  return (
    <ul className="tiers">
      {tiers.map((t, i) => (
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
  );
}
