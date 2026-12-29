"use client";

import { Children, useEffect, useRef, type ReactNode } from "react";
import { useKept } from "./way-back";

/** O último da fileira: traz os próximos. Com `endless`, traz sozinho quando a pessoa chega perto. */
export function LoadMore({ label, busy, endless, onClick }: { label: string; busy?: boolean; endless?: boolean; onClick: () => void }) {
  const spot = useRef<HTMLLIElement>(null);
  // Refeito a cada leva: se ainda estiver à vista, chama de novo.
  useEffect(() => {
    if (!endless) return;
    const near = new IntersectionObserver(([entry]) => entry!.isIntersecting && onClick(), { rootMargin: "0px 0px 600px" });
    near.observe(spot.current!);
    return () => near.disconnect();
  }, [endless, onClick]);
  return (
    <li className="load" ref={spot}>
      <button type="button" onClick={onClick} disabled={busy} aria-label={`Carregar mais: ${label}`}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        {busy ? "Carregando…" : "Carregar mais"}
      </button>
    </li>
  );
}

/** Mostra os primeiros e vai trazendo o resto. `endless` só serve para a última lista da tela. */
export function MoreList({ label, step, className, endless, children }: { label: string; step: number; className?: string; endless?: boolean; children: ReactNode }) {
  const all = Children.toArray(children);
  const [many, setMany] = useKept(label, step);
  return (
    <ul className={className}>
      {all.slice(0, many)}
      {all.length > many && <LoadMore label={label} endless={endless} onClick={() => setMany(many + step)} />}
    </ul>
  );
}
