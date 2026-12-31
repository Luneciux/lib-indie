import { markYearBadge, unmarkYearBadge } from "@/app/actions";
import { formatDay, formatShortDay, today } from "@/lib/dates";
import { byDay, canMark, YEAR_GROUPS, type YearBadge } from "@/lib/year-badges";
import type { YearOfBadges } from "@/lib/year-marks";
import { ActionForm } from "./action-form";
import { Medal } from "./medal";
import { Pick } from "./pick";
import { Sheet } from "./sheet";

/** Quanto falta, ou quando foi. */
const state = (b: YearBadge) => (b.mark ? formatShortDay(b.mark.day) : b.done ? "Feita" : b.auto && b.auto.goal > 1 ? `${b.now} de ${b.auto.goal}` : b.day && formatShortDay(b.day));

/** As que se faz uma vez no ano, por assunto. Só o ano que está valendo pode ser marcado. */
export function YearBadges({ badges, open }: { badges: YearBadge[]; /** Dá para marcar agora. */ open: boolean }) {
  const groups = YEAR_GROUPS.map((group) => {
    const items = badges.filter((b) => b.group === group.id).sort(group.id === "feriados" ? byDay : () => 0);
    const count = `${items.filter((b) => b.done).length} de ${items.length}`;
    const node = (
      <section className="group">
        <h2>
          {group.title}, {count}
        </h2>
        <ul className="year-badges">
          {items.map((b) => (
            <li key={b.id}>
              <Sheet
                title={b.name}
                triggerClass={b.done ? "year-badge done" : "year-badge"}
                trigger={
                  <>
                    <Medal icon={b.icon} tone={b.tone} level={b.done ? 1 : 0} />
                    <span>
                      <b>{b.name}</b>
                      <small>{b.about}</small>
                      {!b.done && b.auto && b.auto.goal > 1 && b.now > 0 && <progress max={b.auto.goal} value={b.now} aria-hidden />}
                    </span>
                    {state(b) && <small className="when">{state(b)}</small>}
                  </>
                }
              >
                <Details badge={b} open={open} />
              </Sheet>
            </li>
          ))}
        </ul>
      </section>
    );
    return { id: group.id, title: group.title, node };
  });
  return <Pick groups={groups} label="Assunto" />;
}

function Details({ badge: b, open }: { badge: YearBadge; open: boolean }) {
  return (
    <div className="year-one">
      <Medal icon={b.icon} tone={b.tone} level={b.done ? 1 : 0} />
      <p>{b.about}.</p>
      {b.mark?.note && <q>{b.mark.note}</q>}
      {b.done && <p className="hint">{b.mark ? `Feita em ${formatDay(b.mark.day)}` : "O app percebeu sozinho que você já fez."}</p>}
      {!b.done && b.auto && (
        <p className="hint">
          {b.auto.goal > 1 && `Você fez ${b.now} de ${b.auto.goal}. `}
          O app marca sozinho{b.byHand ? ". Se ele não perceber, marque você." : "."}
        </p>
      )}
      {!b.done && b.day && b.day > today() && <p className="hint">Dá para marcar a partir de {formatDay(b.day)}</p>}
      {open && canMark(b) && (b.mark || !b.done) && (!b.day || b.day <= today()) && (
        <ActionForm action={markYearBadge} submit={b.mark ? "Salvar lembrança" : "Fiz!"} tone={b.mark ? "quiet" : "main"} hidden={{ badge: b.id }}>
          <label>
            Lembrança, se quiser. Só você vê.
            <input name="note" maxLength={200} defaultValue={b.mark?.note} placeholder="Onde foi, com quem, que livro" autoComplete="off" />
          </label>
        </ActionForm>
      )}
      {open && b.mark && <ActionForm action={unmarkYearBadge} submit="Desmarcar" pendingLabel="Desmarcando…" tone="danger" hidden={{ badge: b.id }} />}
    </div>
  );
}

/** O andamento do ano, em uma barra. */
export const YearProgress = ({ of }: { of: Pick<YearOfBadges, "done" | "badges"> }) => (
  <>
    <span className="xp-bar" aria-hidden>
      <i style={{ width: `${(of.done / of.badges.length) * 100}%`, minWidth: of.done ? undefined : 0 }} />
    </span>
    <small>
      {of.done} de {of.badges.length}
    </small>
  </>
);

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
