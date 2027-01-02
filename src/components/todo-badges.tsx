import { markTodo, saveTodoNote, unmarkTodo } from "@/app/actions";
import { formatDay } from "@/lib/dates";
import { canMark, type TodoBadge } from "@/lib/todo-badges";
import { ActionForm } from "./action-form";
import { amount, BadgeTile, ShareBadge, Tiers } from "./badge-grid";
import { Medal } from "./medal";

/** Uma coisa para fazer, com o mesmo desenho das que crescem com a leitura. */
export function TodoTile({ badge: b }: { badge: TodoBadge }) {
  return (
    <BadgeTile badge={{ ...b, title: b.name }} sheet={b.name}>
      <div className="todo-one">
        <p>
          {b.about}. Você tem {amount(b.now, b)}.
        </p>
        {b.from && <p className="hint">Saiu de {b.from}.</p>}
        {b.comes && <p className="hint">{b.open ? "O dia já chegou. Fez depois dele? Também vale." : `Dá para marcar a partir de ${formatDay(b.comes)}. Se passar do dia, ainda vale.`}</p>}
        {b.yearly && !b.comes && !b.open && <p className="hint">A deste ano você já fez. No próximo ela sobe mais um.</p>}
        {b.auto && <p className="hint">O app conta sozinho{canMark(b) ? ". Se ele não perceber, ou se você fizer depois da data, marque você." : "."}</p>}
        {b.open && (
          <ActionForm action={markTodo} submit={b.times.length > 0 ? "Fiz de novo!" : "Fiz!"} hidden={{ badge: b.id }}>
            <label>
              Lembrança, se quiser. Só você vê.
              <input name="note" maxLength={200} placeholder="Onde foi, com quem, que livro" autoComplete="off" />
            </label>
          </ActionForm>
        )}
        <ShareBadge badge={b} quiet={b.open} />
        <Tiers badge={b} tiers={b.tiers.map((goal, i) => ({ goal, name: `Nível ${i + 1}` }))} />
        {b.times.length > 0 && (
          <ul className="todo-times">
            {b.times.map((t) => (
              <li key={`${t.year} ${t.key}`}>
                <b>{formatDay(t.day)}</b>
                {t.note && <q>{t.note}</q>}
                <details>
                  <summary>Mudar</summary>
                  <ActionForm action={saveTodoNote} submit="Salvar lembrança" tone="quiet" hidden={{ badge: t.key, year: String(t.year) }}>
                    <label>
                      Lembrança
                      <input name="note" maxLength={200} defaultValue={t.note} autoComplete="off" />
                    </label>
                  </ActionForm>
                  <ActionForm action={unmarkTodo} submit="Desmarcar esta vez" pendingLabel="Desmarcando…" tone="danger" hidden={{ badge: t.key, year: String(t.year) }} />
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BadgeTile>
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
