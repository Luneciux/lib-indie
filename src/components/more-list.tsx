"use client";

import { Children, type ReactNode } from "react";
import { useKept } from "./way-back";

/** O último da fileira: traz os próximos. */
export function LoadMore({ label, busy, onClick }: { label: string; busy?: boolean; onClick: () => void }) {
  return (
    <li className="load">
      <button type="button" onClick={onClick} disabled={busy} aria-label={`Carregar mais: ${label}`}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        {busy ? "Carregando…" : "Carregar mais"}
      </button>
    </li>
  );
}

/** Uma fileira que mostra os primeiros e vai trazendo o resto. */
export function MoreList({ label, step, className, children }: { label: string; step: number; className?: string; children: ReactNode }) {
  const all = Children.toArray(children);
  const [many, setMany] = useKept(label, step);
  return (
    <ul className={className}>
      {all.slice(0, many)}
      {all.length > many && <LoadMore label={label} onClick={() => setMany(many + step)} />}
    </ul>
  );
}
