"use client";

import { useState, useTransition } from "react";
import { setRead } from "@/app/actions";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";

type Item = { id: string; title: string; author: string; coverUrl: string | null; read: boolean; reviewed: boolean; reading: boolean };

/** Marca vários livros como lidos, ou desmarca, e salva tudo junto. */
export function ReadMarker({ books }: { books: Item[] }) {
  const [query, setQuery] = useState("");
  /** Só os que a pessoa mudou nesta tela. */
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const isOn = (b: Item) => b.read !== changed.has(b.id);
  const wanted = titleKey(query);
  const shown = books.filter((b) => titleKey(b.title + b.author).includes(wanted));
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
      {shown.length === 0 && <p className="empty">Nenhum livro com esse nome.</p>}
      {free.length > 1 && (
        <button type="button" className="button quiet toggle-all" disabled={pending} onClick={() => flip(free.filter((b) => isOn(b) === allOn))}>
          {allOn ? "Desmarcar todos" : "Marcar todos"}
          {wanted && " desta busca"}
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
                {b.reviewed ? <small>Você avaliou</small> : b.reading && <small>Lendo agora</small>}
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
