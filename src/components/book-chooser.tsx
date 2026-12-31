"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Pages } from "@/lib/book-pages";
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
  /** De que casa é. Vazio: fora da estante, ou de alguém sem casa. */
  house: { id: string; name: string; mine: boolean } | null;
  /** null: ninguém sabe. Sem valor: falta procurar. */
  pages?: Pages | null;
  /** Por que combina com a pessoa. */
  why?: string | null;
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

const PER_ASK = 8;

/** Procura as páginas dos livros à mostra, alguns por vez, enquanto a pessoa escolhe. */
function usePages() {
  const [found, setFound] = useState<Record<string, Pages | null>>({});
  const queue = useRef<string[]>([]);
  const asked = useRef(new Set<string>());
  const running = useRef(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const ask = useCallback(async (keys: string[]) => {
    const fresh = keys.filter((k) => !asked.current.has(k));
    for (const k of fresh) asked.current.add(k);
    // O que acabou de aparecer na tela passa na frente.
    queue.current.unshift(...fresh);
    if (running.current) return;
    running.current = true;
    while (here.current && queue.current.length) {
      const livros = queue.current.splice(0, PER_ASK);
      try {
        const response = await fetch("/api/paginas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ livros }) });
        if (!response.ok) break;
        const { pages } = (await response.json()) as { pages: Record<string, Pages | null> };
        setFound((now) => ({ ...now, ...pages }));
      } catch {
        // Sem conexão: a lista funciona sem as páginas.
        break;
      }
    }
    running.current = false;
  }, []);
  return [found, ask] as const;
}

/** Os livros de cada casa, a minha primeiro. O que não é de casa nenhuma fica no fim. */
export function byHouse(books: Candidate[]) {
  const groups = new Map<string, { id: string; name: string; order: number; books: Candidate[] }>();
  for (const b of books) {
    const id = b.house?.id ?? (b.bookId ? "outros" : "fora");
    const group = groups.get(id) ?? { id, name: b.house?.name ?? (b.bookId ? "Outros da família" : "Fora da estante"), order: b.house ? (b.house.mine ? 0 : 1) : b.bookId ? 2 : 3, books: [] };
    group.books.push(b);
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "pt-BR"));
}

/** Escolhe vários livros da estante e de Quero ler, separados por casa. */
export function BookChooser({ books, chosen, onChange }: { books: Candidate[]; chosen: string[]; onChange: (keys: string[]) => void }) {
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("falta");
  const [query, setQuery] = useState("");
  const [found, ask] = usePages();
  const wanted = titleKey(query);
  const { shows } = VIEWS.find((v) => v.value === view)!;
  const groups = byHouse(books.filter((b) => (wanted ? titleKey(b.title + b.author).includes(wanted) : shows(b))));
  const single = byHouse(books).length === 1;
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
      {groups.length === 0 && <p className="empty">Nenhum livro por aqui.</p>}
      {groups.map((g, i) => (
        <House key={`${wanted ? "busca" : view} ${g.id}`} name={g.name} alone={single} first={i === 0 || Boolean(wanted)} books={g.books} chosen={chosen} found={found} ask={ask} onToggle={toggle} />
      ))}
    </div>
  );
}

type HouseProps = {
  name: string;
  /** Com uma casa só, a lista não precisa de título. */
  alone: boolean;
  /** Começa aberta. */
  first: boolean;
  books: Candidate[];
  chosen: string[];
  found: Record<string, Pages | null>;
  ask: (keys: string[]) => void;
  onToggle: (key: string) => void;
};

function House({ name, alone, first, books, chosen, found, ask, onToggle }: HouseProps) {
  const [open, setOpen] = useState(first);
  const [many, setMany] = useState(STEP);
  const shown = open || alone ? books.slice(0, many) : [];
  const missing = shown.filter((b) => b.pages === undefined).map((b) => b.key).join("\n");
  useEffect(() => {
    if (missing) ask(missing.split("\n"));
  }, [missing, ask]);
  const picked = books.filter((b) => chosen.includes(b.key)).length;
  return (
    <section className="chooser-house">
      {!alone && (
        <h3>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span>
              {name}
              <small>
                {books.length} {books.length === 1 ? "livro" : "livros"}
                {picked > 0 && `, ${picked} ${picked === 1 ? "escolhido" : "escolhidos"}`}
              </small>
            </span>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </h3>
      )}
      {shown.length > 0 && (
        <ul className="rows">
          {shown.map((b) => {
            const pages = b.pages ?? found[b.key];
            return (
              <li key={b.key}>
                <label className="row">
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                  <span>
                    <b>{b.title}</b>
                    <small>{b.author}</small>
                    {pages && (
                      <small>
                        {pages.exact ? "" : "Cerca de "}
                        {pages.count} páginas
                      </small>
                    )}
                    {!b.read && b.why && <small className="fits">{b.why}</small>}
                    {alone && !b.bookId && <small>Fora da estante</small>}
                  </span>
                  <input type="checkbox" checked={chosen.includes(b.key)} onChange={() => onToggle(b.key)} />
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {shown.length > 0 && books.length > many && (
        <button type="button" className="button quiet" onClick={() => setMany(many + STEP)}>
          Mostrar mais
        </button>
      )}
    </section>
  );
}
