"use client";

import { useState } from "react";
import { clearMyHistory } from "@/app/actions";
import { ActionForm } from "./action-form";

type Part = { id: string; label: string; about: string };

/** Escolhe de quando e o que apagar da própria conta. */
export function ClearForm({ parts, counts }: { parts: readonly Part[]; counts: Record<"tudo" | "hoje", Record<string, number>> }) {
  const [when, setWhen] = useState<"tudo" | "hoje">("hoje");
  const [picked, setPicked] = useState(["ritmo"]);
  const now = counts[when];
  const chosen = parts.filter((p) => picked.includes(p.id) && now[p.id]! > 0);
  const total = chosen.reduce((n, p) => n + now[p.id]!, 0);
  return (
    <section className="card">
      <div className="chips wrap" role="group" aria-label="De quando">
        <button type="button" aria-pressed={when === "hoje"} onClick={() => setWhen("hoje")}>
          Só o de hoje
        </button>
        <button type="button" aria-pressed={when === "tudo"} onClick={() => setWhen("tudo")}>
          Tudo
        </button>
      </div>
      <ActionForm
        action={clearMyHistory}
        submit={total ? `Apagar ${total.toLocaleString("pt-BR")} ${total === 1 ? "item" : "itens"}` : "Nada para apagar"}
        pendingLabel="Apagando…"
        tone="danger"
        disabled={!total}
        hidden={{ parts: chosen.map((p) => p.id).join(","), when }}
      >
        {parts.map((p) => (
          <label key={p.id} className="check">
            <input type="checkbox" checked={picked.includes(p.id) && now[p.id]! > 0} disabled={!now[p.id]} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />
            <span>
              {p.label}, {now[p.id]!.toLocaleString("pt-BR")}
              <small>{p.about}</small>
            </span>
          </label>
        ))}
        <p className="hint">Não dá para desfazer. Os seus livros, listas, planos, família e empréstimos continuam como estão.</p>
      </ActionForm>
    </section>
  );
}
