"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setRead } from "@/app/actions";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";
import { useKept } from "./way-back";

type Item = { id: string; title: string; author: string; coverUrl: string | null; read: boolean; reviewed: boolean; reading: boolean };

const VIEWS = [
  { value: "li", label: "Já li", shows: (b: Item) => b.read },
  { value: "avaliar", label: "Falta avaliar", shows: (b: Item) => b.read && !b.reviewed && !b.reading },
  { value: "avaliados", label: "Avaliados", shows: (b: Item) => b.reviewed },
  { value: "falta", label: "Não li", shows: (b: Item) => !b.read },
  { value: "todos", label: "Todos", shows: () => true },
] as const;
export type ReadView = (typeof VIEWS)[number]["value"];

/** Marca vários livros como lidos, ou desmarca, e salva tudo junto. */
export function ReadMarker({ books, start: first }: { books: Item[]; start: ReadView }) {
  const [view, setView] = useKept<ReadView>("lidos", first);
  const [query, setQuery] = useKept("busca", "");
  /** Só os que a pessoa mudou nesta tela. */
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const isOn = (b: Item) => b.read !== changed.has(b.id);
  const wanted = titleKey(query);
  const { shows } = VIEWS.find((v) => v.value === view)!;
  const shown = books.filter((b) => shows(b) && titleKey(b.title + b.author).includes(wanted));
  const free = shown.filter((b) => !b.reviewed);
  const allOn = free.every(isOn);
  const added = books.filter((b) => changed.has(b.id) && !b.read);
  const removed = books.filter((b) => changed.has(b.id) && b.read);

  const flip = (items: Item[]) => {
    const next = new Set(changed);
    for (const { id } of items) if (!next.delete(id)) next.add(id);
    setChanged(next);
    setSaved(false);
  };
  const save = () =>
    start(async () => {
      const result = await setRead(added.map((b) => b.id), removed.map((b) => b.id));
      setError(result.error ?? "");
      if (result.error) return;
      setChanged(new Set());
      setSaved(true);
    });

  return (
    <section className="chooser">
      <input
        className="search"
        type="search"
        placeholder="Título ou autor"
        aria-label="Buscar na estante"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="chips wrap" role="group" aria-label="Quais livros mostrar">
        {VIEWS.map((v) => (
          <button key={v.value} type="button" aria-pressed={v.value === view} onClick={() => setView(v.value)}>
            {v.label} <small>{books.filter(v.shows).length}</small>
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="empty">{wanted ? "Nenhum livro com esse nome." : "Nenhum livro por aqui."}</p>}
      {view !== "li" && free.length > 1 && (
        <button type="button" className="button quiet toggle-all" disabled={pending} onClick={() => flip(free.filter((b) => isOn(b) === allOn))}>
          {allOn ? "Desmarcar todos" : "Marcar todos"}
          {(wanted || view !== "todos") && " desta lista"}
        </button>
      )}
      <ul className="rows">
        {shown.map((b) => (
          <li key={b.id}>
            <label className="row">
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <small>{b.author}</small>
                {b.reading ? (
                  <small>Lendo agora</small>
                ) : b.reviewed ? (
                  <small>Você avaliou</small>
                ) : (
                  b.read && <Link href={`/livro/${b.id}/avaliar`}>Falta avaliar</Link>
                )}
              </span>
              <input type="checkbox" checked={isOn(b)} disabled={b.reviewed || pending} onChange={() => flip([b])} />
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {saved && !changed.size && <p role="status">Pronto, salvei.</p>}
      {changed.size > 0 && (
        <div className="pair sticky">
          <button className="button main" onClick={save} disabled={pending}>
            {pending
              ? "Salvando…"
              : [added.length && `Marcar ${added.length}`, removed.length && `${added.length ? "tirar" : "Tirar"} ${removed.length}`].filter(Boolean).join(" e ")}
          </button>
        </div>
      )}
    </section>
  );
}
