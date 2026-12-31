"use client";

import { useEffect, useRef, useState } from "react";
import { LOVED } from "@/lib/loved-books";
import type { Duel } from "@/lib/reader-traits";
import { Cover } from "./cover";

/** O tempo de ver o livro escolhido crescer antes do próximo duelo. */
const PAUSE = 420;

type Props = { duel: Duel; at: number; many: number; busy: boolean; onPick: (winner: string | null) => void };

/** Dois livros, um toque. Não precisa ter lido: a frase de cada um já diz do que se trata. */
export function DuelGame({ duel, at, many, busy, onPick }: Props) {
  const [won, setWon] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const choose = (id: string) => {
    if (won) return;
    setWon(id);
    timer.current = setTimeout(() => onPick(id), PAUSE);
  };
  return (
    <>
      <h2>Qual você abriria primeiro?</h2>
      <p className="hint">Não precisa ter lido. Vá pelo que chama você.</p>
      <div className="duel-dots" role="img" aria-label={`Duelo ${at + 1} de ${many}`}>
        {Array.from({ length: many }, (_, i) => (
          <i key={i} data-on={i <= at || undefined} />
        ))}
      </div>
      <div className="duel">
        {duel.sides.map((side) => {
          const book = LOVED.find((b) => b.id === side.id)!;
          return (
            <button key={side.id} type="button" disabled={busy} data-won={won === side.id || undefined} data-lost={(won !== null && won !== side.id) || undefined} onClick={() => choose(side.id)}>
              <Cover title={book.title} author={book.author} url={book.coverUrl} />
              <b>{book.title}</b>
              <span>{side.hook}</span>
            </button>
          );
        })}
        <em aria-hidden>ou</em>
      </div>
      <button type="button" className="button quiet" disabled={busy || won !== null} onClick={() => onPick(null)}>
        {busy ? "Salvando…" : "Nenhum dos dois"}
      </button>
    </>
  );
}
