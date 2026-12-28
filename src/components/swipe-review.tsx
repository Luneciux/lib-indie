"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Choice, Near } from "@/lib/near";
import { Cover } from "./cover";
import { NearChoices, Versus } from "./near-choice";

export type ReviewItem = {
  title: string;
  author: string;
  sure: boolean;
  /** Um livro parecido: em vez de confirmar, a pessoa escolhe qual fica. */
  near?: Near;
  choice?: Choice;
  keep: boolean;
  /** Sem valor enquanto a capa não foi procurada. */
  coverUrl?: string | null;
};

type Props<T extends ReviewItem> = {
  items: T[];
  onChange: (index: number, patch: Partial<ReviewItem>) => void;
  onDone: () => void;
};

/** Quanto arrastar para valer, em pixels. */
const FAR = 90;
/** Quantas capas são procuradas antes de o cartão aparecer. */
const AHEAD = 3;

/** Um livro por vez: arrastar para a direita confirma, para a esquerda remove. */
export function SwipeReview<T extends ReviewItem>({ items, onChange, onDone }: Props<T>) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [editing, setEditing] = useState(false);
  const [gone, setGone] = useState<{ index: number; keep: boolean; from: number } | null>(null);
  const start = useRef<number | null>(null);
  const asked = useRef(new Set<string>());
  const latest = useRef(items);
  latest.current = items;
  const item = items[index]!;

  // Procura as capas dos próximos cartões, uma vez para cada título e autor.
  useEffect(() => {
    if (editing) return;
    items.slice(index, index + AHEAD).forEach((book, offset) => {
      const key = `${index + offset}|${book.title}|${book.author}`;
      if (book.coverUrl !== undefined || asked.current.has(key)) return;
      asked.current.add(key);
      // Se o título foi corrigido enquanto a busca rodava, a resposta antiga não serve.
      const found = (coverUrl: string | null) => {
        const now = latest.current[index + offset];
        if (now?.title === book.title && now.author === book.author) onChange(index + offset, { coverUrl });
      };
      fetch(`/api/cover?${new URLSearchParams({ title: book.title, author: book.author })}`)
        .then((response) => response.json())
        .then((data: { cover?: string | null }) => found(data.cover ?? null))
        // Sem capa, o cartão mostra a desenhada.
        .catch(() => found(null));
    });
  }, [items, index, editing, onChange]);

  const decide = (keep: boolean, choice?: Choice) => {
    // Com um parecido, arrastar para a direita não diz qual dos dois fica.
    if (keep && item.near && !choice) return setDrag(0);
    onChange(index, { keep, choice });
    setGone({ index, keep, from: drag });
    setDrag(0);
    setEditing(false);
    if (index + 1 < items.length) setIndex(index + 1);
    else onDone();
  };

  const undo = () => {
    setGone(null);
    setEditing(false);
    setIndex(index - 1);
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (editing || !event.isPrimary) return;
    start.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (start.current !== null) setDrag(event.clientX - start.current);
  };
  const up = () => {
    if (start.current === null) return;
    start.current = null;
    if (Math.abs(drag) >= FAR) decide(drag > 0);
    else setDrag(0);
  };
  // A tela foi rolada, ou o toque foi interrompido: não vale como resposta.
  const cancel = () => {
    start.current = null;
    setDrag(0);
  };

  const keys = (event: KeyboardEvent) => {
    if (editing) return;
    if (event.key === "ArrowRight") decide(true);
    if (event.key === "ArrowLeft") decide(false);
  };

  const face = (book: ReviewItem) => book.near ? (
    <>
      <em>Estes dois se parecem</em>
      <Versus near={book.near} book={book} />
    </>
  ) : (
    <>
      <Cover title={book.title} author={book.author} url={book.coverUrl ?? null} />
      <b>{book.title}</b>
      <span>{book.author || "Autor não identificado"}</span>
      {!book.sure && <em className="doubt">Difícil de ler, confira o título</em>}
    </>
  );

  const strength = Math.min(1, Math.abs(drag) / FAR);
  const next = items[index + 1];

  return (
    <div className="swipe">
      <p className="hint" aria-live="polite">
        Livro {index + 1} de {items.length}
      </p>
      <progress value={index} max={items.length} aria-hidden />
      <div className="deck">
        {next && (
          <div className="swipe-card under" aria-hidden>
            {face(next)}
          </div>
        )}
        <div
          key={index}
          className={`swipe-card ${start.current === null ? "still" : ""}`}
          style={{ transform: `translateX(${drag}px) rotate(${drag / 22}deg)` }}
          tabIndex={0}
          role="group"
          aria-label={`${item.title}. ${item.near ? "Parece com outro: escolha abaixo qual fica." : "Seta para a direita confirma, para a esquerda remove."}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          onKeyDown={keys}
        >
          {editing ? (
            <form
              className="form"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const title = String(form.get("title")).trim();
                const author = String(form.get("author")).trim();
                if (title !== item.title || author !== item.author)
                  onChange(index, { title, author, sure: true, coverUrl: undefined });
                setEditing(false);
              }}
            >
              <label>
                Título
                <input name="title" required maxLength={300} defaultValue={item.title} autoFocus />
              </label>
              <label>
                Autor
                <input name="author" maxLength={300} defaultValue={item.author} />
              </label>
              <button className="button quiet">Pronto</button>
            </form>
          ) : (
            face(item)
          )}
          <i className={`stamp ${drag > 0 ? "yes" : "no"}`} style={{ opacity: strength }} aria-hidden>
            {drag > 0 ? "Confirmar" : "Remover"}
          </i>
        </div>
        {gone && gone.index !== index && (
          <div
            key={`gone-${gone.index}`}
            className={`swipe-card gone ${gone.keep ? "right" : "left"}`}
            style={{ "--from": `${gone.from}px` } as React.CSSProperties}
            onAnimationEnd={() => setGone(null)}
            aria-hidden
          >
            {face(items[gone.index]!)}
          </div>
        )}
      </div>
      {item.near && !editing && <NearChoices near={item.near} choice={item.choice} onChoose={(choice) => decide(true, choice)} />}
      <div className="swipe-actions">
        <button type="button" className="no" aria-label="Remover" onClick={() => decide(false)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <button type="button" aria-label="Voltar um livro" disabled={index === 0} onClick={undo}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2" />
          </svg>
        </button>
        <button type="button" aria-label="Corrigir título e autor" aria-pressed={editing} onClick={() => setEditing(!editing)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />
          </svg>
        </button>
        {!item.near && (
          <button type="button" className="yes" aria-label="Confirmar" onClick={() => decide(true)}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M5 13l4 4L19 7" />
            </svg>
          </button>
        )}
      </div>
      <button type="button" className="link" onClick={onDone}>
        Ver tudo em lista
      </button>
    </div>
  );
}
