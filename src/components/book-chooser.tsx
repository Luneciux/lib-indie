"use client";

import { useState } from "react";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";

export type Candidate = {
  key: string;
  title: string;
  author: string;
  coverUrl: string | null;
  bookId: string | null;
  read: boolean;
  wanted: boolean;
  /** Para escolher uma série desde o começo. */
  series: { id: string; position: number } | null;
};

const VIEWS = [
  { value: "falta", label: "Não li", shows: (b: Candidate) => !b.read && b.bookId !== null },
  { value: "quero", label: "Quero ler", shows: (b: Candidate) => b.wanted },
  { value: "li", label: "Já li", shows: (b: Candidate) => b.read },
] as const;
const STEP = 40;

/** Completa a escolha com os próximos da fila. De uma série, entra primeiro o que vem antes. */
export function fill(books: Candidate[], chosen: string[], many: number) {
  const next = [...chosen];
  for (const b of books) {
    if (next.length >= many) break;
    if (b.read || next.includes(b.key)) continue;
    const first = b.series
      ? books.filter((o) => o.series?.id === b.series!.id && !o.read && !next.includes(o.key)).sort((x, y) => x.series!.position - y.series!.position)[0]!
      : b;
    next.push(first.key);
  }
  return next;
}

/** Escolhe vários livros da estante e de Quero ler. */
export function BookChooser({ books, chosen, onChange }: { books: Candidate[]; chosen: string[]; onChange: (keys: string[]) => void }) {
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("falta");
  const [query, setQuery] = useState("");
  const [many, setMany] = useState(STEP);
  const wanted = titleKey(query);
  const { shows } = VIEWS.find((v) => v.value === view)!;
  const found = books.filter((b) => (wanted ? titleKey(b.title + b.author).includes(wanted) : shows(b)));
  const toggle = (key: string) => onChange(chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key]);
  return (
    <div className="chooser">
      <input className="search" type="search" placeholder="Título ou autor" aria-label="Buscar livros" value={query} onChange={(e) => setQuery(e.target.value)} />
      {!wanted && (
        <div className="chips wrap" role="group" aria-label="Quais livros mostrar">
          {VIEWS.map((v) => (
            <button key={v.value} type="button" aria-pressed={v.value === view} onClick={() => setView(v.value)}>
              {v.label} <small>{books.filter(v.shows).length}</small>
            </button>
          ))}
        </div>
      )}
      {found.length === 0 && <p className="empty">Nenhum livro por aqui.</p>}
      <ul className="rows">
        {found.slice(0, many).map((b) => (
          <li key={b.key}>
            <label className="row">
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <small>{b.author}</small>
                {!b.bookId && <small>Fora da estante</small>}
              </span>
              <input type="checkbox" checked={chosen.includes(b.key)} onChange={() => toggle(b.key)} />
            </label>
          </li>
        ))}
      </ul>
      {found.length > many && (
        <button type="button" className="button quiet" onClick={() => setMany(many + STEP)}>
          Mostrar mais
        </button>
      )}
    </div>
  );
}
