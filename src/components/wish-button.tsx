"use client";

import { useState, useTransition } from "react";
import { setWish } from "@/app/actions";

type Props = { book: { title: string; author: string; coverUrl: string | null }; on: boolean; /** Só o ícone. */ round?: boolean; onChange?: (on: boolean) => void };

/** Põe ou tira um livro da minha lista do que quero ler. */
export function WishButton({ book, on, round, onChange }: Props) {
  const [wanted, setWanted] = useState(on);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const toggle = () => {
    const next = !wanted;
    setWanted(next);
    onChange?.(next);
    start(async () => {
      const result = await setWish(book, next).catch(() => ({ error: "Não deu certo. Tente de novo." }));
      setError(result.error ?? "");
      if (result.error) {
        setWanted(!next);
        onChange?.(!next);
      }
    });
  };

  return (
    <div className="wish">
      <button type="button" className={round ? "round" : "button quiet"} aria-pressed={wanted} aria-label={round ? "Quero ler" : undefined} title={round ? "Quero ler" : undefined} disabled={pending} onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M7 4h10v16l-5-4-5 4z" />
        </svg>
        {!round && (wanted ? "Na lista para ler" : "Quero ler")}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
