"use client";

import { useState, useTransition } from "react";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";

type Item = { id: string; title: string; author: string; coverUrl: string | null };

type Props = {
  books: Item[];
  startOpen: boolean;
  /** Põe os escolhidos na lista. */
  add: (bookIds: string[]) => Promise<{ error?: string }>;
};

/** Escolhe vários livros da estante para pôr na lista de uma vez. */
export function ListPicker({ books, startOpen, add }: Props) {
  const [open, setOpen] = useState(startOpen);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (!books.length) return <p className="empty">Todos os livros da estante já estão nesta lista.</p>;
  if (!open)
    return (
      <button className="button main" onClick={() => setOpen(true)}>
        Adicionar livros
      </button>
    );

  const wanted = titleKey(query);
  const shown = books.filter((b) => titleKey(b.title + b.author).includes(wanted));
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  const save = () =>
    start(async () => {
      const result = await add([...chosen]);
      if (result.error) return setError(result.error);
      setChosen(new Set());
      setQuery("");
      setOpen(false);
    });

  return (
    <section className="chooser">
      <input
        className="search"
        type="search"
        placeholder="Buscar na estante"
        aria-label="Buscar na estante"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {shown.length === 0 && <p className="empty">Nenhum livro com esse nome.</p>}
      <ul className="rows">
        {shown.map((b) => (
          <li key={b.id}>
            <label className="row">
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <small>{b.author}</small>
              </span>
              <input type="checkbox" checked={chosen.has(b.id)} onChange={() => toggle(b.id)} />
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="pair sticky">
        <button className="button quiet" onClick={() => setOpen(false)}>
          Cancelar
        </button>
        <button className="button main" onClick={save} disabled={!chosen.size || pending}>
          {pending ? "Salvando…" : `Adicionar ${chosen.size || ""}`}
        </button>
      </div>
    </section>
  );
}
