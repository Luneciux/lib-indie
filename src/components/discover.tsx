"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { setWish } from "@/app/actions";
import type { FoundBook } from "@/lib/book-search";
import { placeOf, uniqueWorks, type ShelfWork } from "@/lib/discover";
import { sameWork } from "@/lib/title";
import { BarcodeScanner } from "./barcode-scanner";
import { Cover } from "./cover";
import { useKept } from "./way-back";
import { WishButton } from "./wish-button";

type Work = { title: string; author: string };
type Found = { q: string; books: FoundBook[]; error?: string };

/** O catálogo não tem o livro: a pessoa escreve o que sabe. */
function ByHand({ title }: { title: string }) {
  const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: string }>({});
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const book = { title: String(data.get("title")).trim(), author: String(data.get("author")).trim(), coverUrl: null };
    setState({ busy: true });
    const result = await setWish(book, true).catch(() => ({ error: "Não deu certo. Tente de novo." }));
    if (result.error) return setState({ error: result.error });
    form.reset();
    setState({ saved: book.title });
  };
  return (
    <details className="card by-hand">
      <summary>Não achou? Escreva à mão</summary>
      <form className="form" onSubmit={save}>
        <label>
          Título
          <input name="title" defaultValue={title} required maxLength={300} autoComplete="off" />
        </label>
        <label>
          Autor
          <input name="author" maxLength={300} autoComplete="off" />
        </label>
        {state.error && (
          <p className="error" role="alert">
            {state.error}
          </p>
        )}
        {state.saved && <p role="status">{state.saved} está em Quero ler.</p>}
        <button className="button main" disabled={state.busy}>
          {state.busy ? "Guardando…" : "Guardar em Quero ler"}
        </button>
      </form>
    </details>
  );
}

/** Busca nos catálogos, com o marcador de Quero ler em cada resultado. */
export function Discover({ shelf, wanted, children }: { shelf: ShelfWork[]; wanted: Work[]; children: ReactNode }) {
  const asked = useSearchParams().get("q")?.trim() ?? "";
  const [query, setQuery] = useState(asked);
  const [found, setFound] = useKept<Found | null>("achados", null);
  const [pending, setPending] = useState(false);
  const last = useRef("");

  const search = async (text: string) => {
    const q = text.trim();
    if (q.length < 2) return;
    last.current = q;
    setQuery(q);
    setPending(true);
    // No endereço, para voltar de um livro e achar a busca como estava.
    window.history.replaceState(null, "", `/descobrir?q=${encodeURIComponent(q)}`);
    let next: Found;
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const { books = [], error } = (await response.json()) as { books?: FoundBook[]; error?: string };
      next = { q, books: uniqueWorks(books), error };
    } catch {
      next = { q, books: [], error: "Sem conexão. Tente de novo." };
    }
    // Uma resposta atrasada não passa por cima da busca mais nova.
    if (last.current !== q) return;
    setFound(next);
    setPending(false);
  };
  useEffect(() => {
    if (asked && !last.current) void search(asked);
  });

  const shown = asked ? found : null;
  return (
    <section className="discover">
      <form
        className="finder"
        onSubmit={(e) => {
          e.preventDefault();
          void search(query);
        }}
      >
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} required minLength={2} maxLength={200} placeholder="Título, autor ou ISBN" aria-label="Título, autor ou ISBN" enterKeyHint="search" />
        <button className="button main" disabled={pending}>
          {pending ? "Buscando…" : "Buscar"}
        </button>
      </form>
      <BarcodeScanner onRead={(isbn) => void search(isbn)} />
      {shown?.error && (
        <p className="error" role="alert">
          {shown.error}
        </p>
      )}
      {shown && !shown.error && !shown.books.length && <p className="empty">Nenhum catálogo tem esse livro.</p>}
      {shown && shown.books.length > 0 && (
        <ul className="rows" aria-busy={pending}>
          {shown.books.map((b) => {
            const place = placeOf(b, shelf);
            return (
              <li key={`${b.title}|${b.author}`} className="row">
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
                <span>
                  <b>{b.title}</b>
                  <small>{b.author}</small>
                  {place && (
                    <small>
                      <Link href={`/livro/${place.id}`}>{place.exact ? (place.read ? "Você já leu" : "Já está na estante") : `Parecido na estante: ${place.title}`}</Link>
                    </small>
                  )}
                </span>
                {!(place?.exact && place.read) && <WishButton round book={{ title: b.title, author: b.author, coverUrl: b.coverUrl }} on={wanted.some((w) => sameWork(w, b))} />}
              </li>
            );
          })}
        </ul>
      )}
      {shown && <ByHand key={shown.q} title={/^[\dXx\s-]+$/.test(shown.q) ? "" : shown.q} />}
      {children}
    </section>
  );
}
