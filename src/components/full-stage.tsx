"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Cover } from "./cover";

type Book = { id: string; title: string; author: string; coverUrl: string | null };
type Props = { books: Book[]; background: string; onStep: (by: number) => void; onClose: () => void; children: ReactNode };

/** Colunas de capas de cada lado, em tela larga. */
const COLUMNS = 6;
const TALL = 6;
/** Sem mexer por este tempo, somem o cursor, o botão de fechar e a barra. */
const IDLE = 2200;

/** Só a retrospectiva na tela, com as capas passando dos lados. Onde o navegador não deixa esconder as barras dele, cobre a página. */
export function FullStage({ books, background, onStep, onClose, children }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [idle, setIdle] = useState(false);
  const latest = useRef({ onStep, onClose });
  useEffect(() => {
    latest.current = { onStep, onClose };
  });

  useLayoutEffect(() => {
    const before = document.activeElement;
    const el = stage.current!;
    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    el.focus();
    el.requestFullscreen?.().catch(() => {});
    // O Esc do navegador sai da tela cheia sem avisar o teclado da página.
    const changed = () => !document.fullscreenElement && latest.current.onClose();
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      document.documentElement.style.overflow = scroll;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") latest.current.onStep(1);
      else if (e.key === "ArrowLeft") latest.current.onStep(-1);
      else if (e.key === "Escape") latest.current.onClose();
      else return;
      e.preventDefault();
    };
    let timer = 0;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), IDLE);
    };
    wake();
    addEventListener("keydown", keys);
    addEventListener("pointermove", wake);
    addEventListener("pointerdown", wake);
    return () => {
      clearTimeout(timer);
      removeEventListener("keydown", keys);
      removeEventListener("pointermove", wake);
      removeEventListener("pointerdown", wake);
    };
  }, []);

  const column = (n: number) => {
    // Cada coluna começa em um livro diferente, e a lista vai duas vezes para o giro não ter emenda.
    const start = Math.floor((n * books.length) / COLUMNS);
    const some = Array.from({ length: Math.max(TALL, Math.min(books.length, 10)) }, (_, i) => books[(start + i) % books.length]!);
    return (
      <div key={n} style={{ "--time": `${some.length * (9 + (n % 3) * 2)}s` } as CSSProperties}>
        {[...some, ...some].map((b, i) => (
          <Cover key={i} title={b.title} author={b.author} url={b.coverUrl} />
        ))}
      </div>
    );
  };
  const half = COLUMNS / 2;
  return (
    <div ref={stage} className="full-stage" role="dialog" aria-modal aria-label="Retrospectiva em tela cheia" tabIndex={-1} data-idle={idle || undefined} style={{ background }}>
      <div className="cover-drift" aria-hidden>
        {Array.from({ length: half }, (_, n) => column(n))}
      </div>
      {children}
      <div className="cover-drift right" aria-hidden>
        {Array.from({ length: half }, (_, n) => column(n + half))}
      </div>
      <button type="button" className="round" aria-label="Sair da tela cheia" onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
