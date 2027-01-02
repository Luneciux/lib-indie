import { GrowingTile } from "@/components/badge-grid";
import { Pick } from "@/components/pick";
import { Screen } from "@/components/screen";
import { TodoTile } from "@/components/todo-badges";
import { getDb } from "@/db";
import { POINTS } from "@/lib/badges";
import { getProgress } from "@/lib/checkins";
import { formatShortDay } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { TODO_GROUPS } from "@/lib/todo-badges";

/** Todas as badges em uma lista só, que nunca recomeça: as que crescem com a leitura e as coisas para fazer. */
export default async function Badges() {
  const user = await requireUser("/perfil/badges");
  const { growing, todos, won } = await getProgress(getDb(), user.id, { mine: true });
  const items = [
    ...growing.map((b) => ({ id: `leitura ${b.id}`, group: "leitura", level: b.level, now: b.now, node: <GrowingTile badge={b} /> })),
    // Os feriados na ordem em que vão chegar.
    ...todos.toSorted((a, b) => (a.comes && b.comes ? a.comes.localeCompare(b.comes) : 0)).map((b) => ({ id: b.id, group: b.group, level: b.level, now: b.now, node: <TodoTile badge={b} /> })),
  ]
    .sort((a, b) => b.level - a.level || Number(b.now > 0) - Number(a.now > 0))
    .map(({ level, now: _, ...i }) => ({ ...i, done: level > 0 }));
  const done = items.filter((i) => i.done).length;
  const next = todos.filter((b) => b.comes).sort((a, b) => a.comes!.localeCompare(b.comes!))[0]!;
  return (
    <Screen block back="/perfil" title="Badges" tagline={won === 0 ? "A primeira está a uma leitura daqui" : won === 1 ? "1 nível conquistado" : `${won.toLocaleString("pt-BR")} níveis conquistados`}>
      <section className="card badge-progress">
        <span className="xp-bar" aria-hidden>
          <i style={{ width: `${(done / items.length) * 100}%`, minWidth: done ? undefined : 0 }} />
        </span>
        <small>
          {done} de {items.length}
        </small>
        <p className="hint">
          Cada nível dá {POINTS.badge} XP. Umas o app marca sozinho. Nas outras, toque e diga que fez. Próxima data, {formatShortDay(next.comes!)}: {next.name}.
        </p>
      </section>
      <Pick groups={[{ id: "leitura", title: "Da leitura" }, ...TODO_GROUPS.filter((g) => todos.some((t) => t.group === g.id)).map(({ id, title }) => ({ id, title }))]} items={items} label="Assunto" />
    </Screen>
  );
}
