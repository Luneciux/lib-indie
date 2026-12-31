"use client";

import { useOptimistic, useState, useTransition } from "react";
import { markPassage } from "@/app/actions";
import type { Passage } from "@/lib/bible-ready";

const keyOf = (p: Passage) => `${p.track} ${p.name}`;

/** Os trechos de hoje de um plano pronto da Bíblia. Tocar marca, tocar de novo desmarca. */
export function Passages({ today, next }: { today: Passage[]; next: Passage[] }) {
  const [shown, flip] = useOptimistic({ today, next }, (all, key: string) => {
    const change = (list: Passage[]) => list.map((p) => (keyOf(p) === key ? { ...p, done: !p.done } : p));
    return { today: change(all.today), next: change(all.next) };
  });
  const [, start] = useTransition();
  const [error, setError] = useState("");
  const toggle = (p: Passage) =>
    start(async () => {
      flip(keyOf(p));
      const result = await markPassage(p.slices, !p.done).catch(() => ({ error: "Não deu certo. Tente de novo." }));
      setError(result.error ?? "");
    });
  const row = (list: Passage[], label: string) => (
    <div className="passages" role="group" aria-label={label}>
      {list.map((p) => (
        <button key={keyOf(p)} type="button" aria-pressed={p.done} onClick={() => toggle(p)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            {p.done ? <path d="M5 13l4 4L19 7" /> : <circle cx="12" cy="12" r="8" />}
          </svg>
          <span>
            <small>{p.label}</small>
            {p.name}
          </span>
        </button>
      ))}
    </div>
  );
  const done = shown.today.filter((p) => p.done).length;
  return (
    <div>
      <h3>
        Bíblia <small>{shown.today.length ? `${done} de ${shown.today.length} hoje` : shown.next.length ? "" : "tudo lido"}</small>
      </h3>
      {shown.today.length > 0 && <p className="hint">Sua família e seus amigos veem os capítulos que você terminar hoje.</p>}
      {shown.today.length > 0 && row(shown.today, "Trechos de hoje")}
      {shown.next.length > 0 && done === shown.today.length && (
        <>
          <p className="hint">Quer adiantar?</p>
          {row(shown.next, "Próximos trechos")}
        </>
      )}
    </div>
  );
}
