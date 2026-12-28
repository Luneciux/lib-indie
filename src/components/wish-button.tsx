"use client";

import { useState, useTransition } from "react";
import { setWish } from "@/app/actions";

type Props = { book: { title: string; author: string; coverUrl: string | null }; on: boolean; small?: boolean };

/** Põe ou tira um livro da minha lista do que quero ler. */
export function WishButton({ book, on, small }: Props) {
  const [wanted, setWanted] = useState(on);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const toggle = () => {
    const next = !wanted;
    setWanted(next);
    start(async () => {
      const result = await setWish(book, next).catch(() => ({ error: "Não deu certo. Tente de novo." }));
      setError(result.error ?? "");
      if (result.error) setWanted(!next);
    });
  };

  return (
    <div className="wish">
      <button type="button" className={`button quiet${small ? " small" : ""}`} aria-pressed={wanted} disabled={pending} onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M7 4h10v16l-5-4-5 4z" />
        </svg>
        {wanted ? "Na lista para ler" : "Quero ler"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
