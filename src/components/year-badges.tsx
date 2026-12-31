import type { ReactNode } from "react";
import { markYearBadge, saveYearNote, unmarkYearBadge } from "@/app/actions";
import { formatDay, today } from "@/lib/dates";
import { byDay, canMark, YEAR_GROUPS, type YearBadge } from "@/lib/year-badges";
import { ActionForm } from "./action-form";
import { amount, BadgeTile, Tiers } from "./badge-grid";
import { Medal } from "./medal";
import { Pick } from "./pick";

/** As do ano, com o mesmo desenho das que crescem com a leitura. Com year, dá para marcar naquele ano. */
export const YearGrid = ({ badges, year }: { badges: YearBadge[]; year?: number }) => (
  <ul className="badges">
    {badges.map((b) => (
      <li key={b.id}>
        <BadgeTile badge={{ ...b, title: b.name }} sheet={b.name}>
          <Details badge={b} year={year} />
        </BadgeTile>
      </li>
    ))}
  </ul>
);

/** Um ano inteiro por assunto. growing são as que crescem com a leitura, que vêm primeiro. */
export function YearBadges({ badges, year, growing }: { badges: YearBadge[]; year?: number; growing?: ReactNode }) {
  const groups = YEAR_GROUPS.map((group) => {
    const items = badges.filter((b) => b.group === group.id).sort(group.id === "feriados" ? byDay : () => 0);
    const node = (
      <section className="group">
        <h2>
          {group.title}, {items.filter((b) => b.done).length} de {items.length}
        </h2>
        <YearGrid badges={items} year={year} />
      </section>
    );
    return { id: group.id, title: group.title, node };
  });
  return <Pick groups={growing ? [{ id: "leitura", title: "Da leitura", node: growing }, ...groups] : groups} label="Assunto" />;
}

function Details({ badge: b, year }: { badge: YearBadge; year?: number }) {
  const early = b.day !== null && b.day > today();
  const again = b.times.length > 0;
  return (
    <div className="year-one">
      <p>
        {b.about}. Você tem {amount(b.now, b)}.
      </p>
      {b.day && <p className="hint">{early ? `Dá para marcar a partir de ${formatDay(b.day)}. Se passar do dia, ainda vale.` : `O dia foi ${formatDay(b.day)}. Fez depois? Também vale.`}</p>}
      {b.auto && <p className="hint">O app conta sozinho{canMark(b) ? ". Se ele não perceber, ou se você fizer depois da data, marque você." : "."}</p>}
      {year && canMark(b) && !early && !(b.once && b.done) && (
        <ActionForm action={markYearBadge} submit={again ? "Fiz de novo!" : "Fiz!"} hidden={{ badge: b.id, year: String(year) }}>
          <label>
            Lembrança, se quiser. Só você vê.
            <input name="note" maxLength={200} placeholder="Onde foi, com quem, que livro" autoComplete="off" />
          </label>
        </ActionForm>
      )}
      <Tiers badge={b} tiers={b.tiers.map((goal, i) => ({ goal, name: b.tiers.length > 1 ? `Nível ${i + 1}` : b.name }))} />
      {again && (
        <ul className="year-times">
          {b.times.map((t) => (
            <li key={`${t.year} ${t.key}`}>
              <b>{formatDay(t.day)}</b>
              {t.note && <q>{t.note}</q>}
              {year && (
                <details>
                  <summary>Mudar</summary>
                  <ActionForm action={saveYearNote} submit="Salvar lembrança" tone="quiet" hidden={{ badge: t.key, year: String(year) }}>
                    <label>
                      Lembrança
                      <input name="note" maxLength={200} defaultValue={t.note} autoComplete="off" />
                    </label>
                  </ActionForm>
                  <ActionForm action={unmarkYearBadge} submit="Desmarcar esta vez" pendingLabel="Desmarcando…" tone="danger" hidden={{ badge: t.key, year: String(year) }} />
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** O andamento do ano, em uma barra. */
export function YearProgress({ badges }: { badges: YearBadge[] }) {
  const done = badges.filter((b) => b.done).length;
  return (
    <>
      <span className="xp-bar" aria-hidden>
        <i style={{ width: `${(done / badges.length) * 100}%`, minWidth: done ? undefined : 0 }} />
      </span>
      <small>
        {done} de {badges.length}
      </small>
    </>
  );
}

/** As que a pessoa já ganhou, para quem visita o perfil dela. */
export const MedalList = ({ badges }: { badges: { id: string; icon: string; tone: string; level: number; label?: string; name: string | null; about: string }[] }) => (
  <ul className="badge-grid">
    {badges.map((b) => (
      <li key={`${b.id} ${b.name}`}>
        <Medal icon={b.icon} tone={b.tone} level={b.level} />
        <b>{b.name}</b>
        <small>{b.label ?? b.about}</small>
      </li>
    ))}
  </ul>
);
