"use client";

import { useEffect, useState } from "react";
import { clearHistory, previewClear } from "@/app/actions";
import type { ClearItem, Lost } from "@/lib/clear-history";
import { formatDay } from "@/lib/dates";
import { ActionForm } from "./action-form";

type Part = { id: string; label: string; about: string };
const FIRST = 5;

/** Escolhe, item por item, o que apagar do próprio histórico. Sem `hoje`, não pergunta de quando. */
export function ClearForm({ parts, tudo, hoje }: { parts: readonly Part[]; tudo: ClearItem[]; hoje?: ClearItem[] }) {
  const [onlyToday, setOnlyToday] = useState(Boolean(hoje));
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<string[]>([]);
  const [lost, setLost] = useState<Lost | "falhou" | null>(null);
  const items = onlyToday ? hoje! : tudo;
  const chosen = items.filter((i) => picked.includes(i.id)).map((i) => i.id);
  const ids = chosen.join("\n");
  const toggle = (some: string[], on: boolean) => setPicked(on ? [...new Set([...picked, ...some])] : picked.filter((id) => !some.includes(id)));

  useEffect(() => {
    setLost(null);
    if (!ids) return;
    let current = true;
    const timer = setTimeout(() => previewClear(ids.split("\n"), onlyToday).then((l) => current && setLost(l), () => current && setLost("falhou")), 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [ids, onlyToday]);

  const groups = parts.map((p) => ({ ...p, items: items.filter((i) => i.part === p.id) }));
  const empty = groups.filter((g) => !g.items.length);
  const all = items.map((i) => i.id);
  return (
    <div className="clear">
      <p className="keep">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M5 4v16M9.5 4v16M14 5l4.5 15" />
        </svg>
        <span>
          <b>{hoje ? "Nenhum livro sai da sua estante" : "Este livro continua na sua estante"}</b>
          <small>Sai só o que você marcar aqui embaixo. Listas, família e empréstimos também ficam.</small>
        </span>
      </p>
      {hoje && (
        <div className="chips wrap" role="group" aria-label="De quando">
          <button type="button" aria-pressed={onlyToday} onClick={() => setOnlyToday(true)}>
            Só o de hoje
          </button>
          <button type="button" aria-pressed={!onlyToday} onClick={() => setOnlyToday(false)}>
            De sempre
          </button>
        </div>
      )}
      <ActionForm
        action={clearHistory}
        submit={chosen.length ? `Apagar ${chosen.length === 1 ? "1 item marcado" : `${chosen.length.toLocaleString("pt-BR")} itens marcados`}` : "Marque o que apagar"}
        pendingLabel="Apagando…"
        tone="danger"
        disabled={!chosen.length}
        hidden={{ ids, when: onlyToday ? "hoje" : "tudo" }}
      >
        {items.length > 1 && (
          <label className="check">
            <input type="checkbox" checked={chosen.length === all.length} onChange={(e) => toggle(all, e.target.checked)} />
            <span>Marcar tudo</span>
          </label>
        )}
        {groups
          .filter((g) => g.items.length)
          .map((g) => {
            const mine = g.items.map((i) => i.id);
            const on = mine.filter((id) => chosen.includes(id)).length;
            const shown = open.includes(g.id) ? g.items : g.items.slice(0, FIRST);
            return (
              <fieldset key={g.id} className="clear-part">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={on === mine.length}
                    ref={(el) => {
                      if (el) el.indeterminate = on > 0 && on < mine.length;
                    }}
                    onChange={(e) => toggle(mine, e.target.checked)}
                  />
                  <span>
                    <b>{g.label}</b>
                    <small>{g.about}</small>
                  </span>
                </label>
                <ul>
                  {shown.map((i) => (
                    <li key={i.id}>
                      <label className="check">
                        <input type="checkbox" checked={chosen.includes(i.id)} onChange={(e) => toggle([i.id], e.target.checked)} />
                        <span>
                          {i.title}
                          <small>{[hoje && i.book, i.day && !onlyToday && formatDay(i.day), i.detail].filter(Boolean).join(", ")}</small>
                          {i.won?.length ? <small>Ganhou {i.won.length === 1 ? "a badge" : "as badges"} {i.won.join(", ")}</small> : null}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                {g.items.length > shown.length && (
                  <button type="button" className="link" onClick={() => setOpen([...open, g.id])}>
                    Ver mais {(g.items.length - shown.length).toLocaleString("pt-BR")}
                  </button>
                )}
              </fieldset>
            );
          })}
        {empty.length > 0 && (
          <div className="clear-none">
            <b>{onlyToday ? "Nada de hoje para apagar" : "Nada para apagar"}</b>
            <ul>
              {empty.map((g) => {
                const before = onlyToday ? tudo.filter((i) => i.part === g.id).length : 0;
                return (
                  <li key={g.id}>
                    {g.label}
                    {before > 0 && `: ${before.toLocaleString("pt-BR")} em De sempre`}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {chosen.length > 0 && (
          <p role="status">
            {!lost
              ? "Vendo o que você perde…"
              : lost === "falhou"
                ? "Não deu para calcular os pontos que você perde."
                : lost.points || lost.badges.length
                ? `Você perde ${[lost.points && `${lost.points.toLocaleString("pt-BR")} ${lost.points === 1 ? "ponto" : "pontos"}`, lost.badges.length && `${lost.badges.length === 1 ? "o nível atual da badge" : "o nível atual das badges"} ${lost.badges.map((b) => b.name).join(", ")}`].filter(Boolean).join(" e ")}.`
                : "Você não perde pontos nem badges."}{" "}
            Não dá para desfazer.
          </p>
        )}
      </ActionForm>
    </div>
  );
}
