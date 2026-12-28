"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Cover } from "./cover";

type Item = { id: string; title: string; author: string; coverUrl: string | null };

/** Capas em roda: uma em foco por vez, trocando sozinha. Arrastar ou tocar em outra muda o foco. */
export function Showcase({ books }: { books: Item[] }) {
  const [focus, setFocus] = useState(0);
  const [held, setHeld] = useState(false);
  const from = useRef<number | null>(null);
  const dragged = useRef(false);
  const count = books.length;
  const step = (by: number) => setFocus((f) => (f + by + count) % count);

  // Recomeça a contagem a cada troca, também quando foi a pessoa que trocou.
  useEffect(() => {
    if (held || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setFocus((f) => (f + 1) % count), 3600);
    return () => clearTimeout(timer);
  }, [focus, held, count]);

  return (
    <div
      className="showcase"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onPointerDown={(e) => {
        from.current = e.clientX;
        dragged.current = false;
      }}
      onPointerUp={(e) => {
        const moved = e.clientX - (from.current ?? e.clientX);
        from.current = null;
        if (Math.abs(moved) < 30) return;
        dragged.current = true;
        step(moved < 0 ? 1 : -1);
      }}
      onPointerCancel={() => (from.current = null)}
    >
      {books.map((b, i) => {
        // Distância até o foco pelo lado mais curto da roda.
        const turn = (i - focus + count) % count;
        const offset = turn > count / 2 ? turn - count : turn;
        return (
          <Link
            key={b.id}
            href={`/livro/${b.id}`}
            aria-label={b.title}
            draggable={false}
            className={offset === 0 ? "focus" : Math.abs(offset) > 2 ? "far" : undefined}
            // As escondidas esperam atrás da última à vista, para não alargar a página.
            style={{ "--o": Math.max(-2, Math.min(2, offset)), "--d": Math.min(3, Math.abs(offset)) } as CSSProperties}
            onClick={(e) => {
              if (dragged.current) e.preventDefault();
              else if (offset !== 0 && e.detail > 0) {
                e.preventDefault();
                setFocus(i);
              }
              dragged.current = false;
            }}
          >
            <Cover title={b.title} author={b.author} url={b.coverUrl} />
          </Link>
        );
      })}
    </div>
  );
}
