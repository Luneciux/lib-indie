"use client";

import { useState, useTransition } from "react";
import { Cover } from "./cover";
import { useGoBack } from "./way-back";

type Item = { id: string; title: string; author: string; coverUrl: string | null; /** Não dá para tirar por aqui. */ locked: boolean };

/** As mesmas capas da lista, para marcar as que saem. */
export function ListEditor({ books, back, remove }: { books: Item[]; back: string; remove: (ids: string[]) => Promise<{ error?: string }> }) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const leave = useGoBack(back);
  const flip = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  const save = () =>
    start(async () => {
      const result = await remove([...chosen]).catch(() => ({ error: "Não deu para salvar. Confira a internet e tente de novo." }));
      if (result.error) setError(result.error);
      else leave();
    });
  return (
    <section className="list-editor">
      <ul className="shelf">
        {books.map((b) => (
          <li key={b.id}>
            <button type="button" className="tile" aria-pressed={chosen.has(b.id)} disabled={b.locked || pending} onClick={() => flip(b.id)}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              {b.locked && <span className="copies">avaliado</span>}
              <i aria-hidden>
                <svg viewBox="0 0 24 24">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </i>
              <span className="caption">{b.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="pair sticky">
        <button type="button" className="button quiet" disabled={pending} onClick={leave}>
          Cancelar
        </button>
        <button type="button" className="button main" disabled={!chosen.size || pending} onClick={save}>
          {pending ? "Tirando…" : `Tirar ${chosen.size || ""}`}
        </button>
      </div>
    </section>
  );
}
