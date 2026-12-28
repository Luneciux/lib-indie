"use client";

import { useState, type FormEvent } from "react";
import { addBook } from "@/app/actions";
import type { FoundBook } from "@/lib/book-search";
import { ActionForm } from "./action-form";
import { BarcodeScanner } from "./barcode-scanner";
import { Cover } from "./cover";

const BLANK: FoundBook = { title: "", author: "", isbn: null, coverUrl: null };

export function BookFinder() {
  const [found, setFound] = useState<FoundBook[] | null>(null);
  const [chosen, setChosen] = useState<FoundBook | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void search(String(new FormData(event.currentTarget).get("q") ?? ""));
  };

  const search = async (query: string, scanned = false) => {
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = (await response.json()) as { books?: FoundBook[]; error?: string };
      setFound(data.books ?? null);
      // O código de barras é de uma edição só: vai direto para conferir.
      if (scanned && data.books?.[0]) setChosen(data.books[0]);
      setError(data.error ?? "");
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setPending(false);
    }
  };

  if (chosen)
    return (
      <section className="card">
        <h2>Conferir e guardar</h2>
        {chosen.title && (
          <span className="preview">
            <Cover title={chosen.title} author={chosen.author} url={chosen.coverUrl} />
          </span>
        )}
        <ActionForm
          action={addBook}
          submit="Pôr na estante"
          hidden={{ isbn: chosen.isbn ?? "", coverUrl: chosen.coverUrl ?? "" }}
        >
          <label>
            Título
            <input name="title" defaultValue={chosen.title} required maxLength={300} />
          </label>
          <label>
            Autor
            <input name="author" defaultValue={chosen.author} maxLength={300} />
          </label>
        </ActionForm>
        <button className="link" onClick={() => setChosen(null)}>
          Voltar para a busca
        </button>
      </section>
    );

  return (
    <section>
      <form className="finder" onSubmit={submit}>
        <input name="q" type="search" required minLength={2} placeholder="Título, autor ou ISBN" aria-label="Título, autor ou ISBN" />
        <button className="button main" disabled={pending}>
          {pending ? "Buscando…" : "Buscar"}
        </button>
      </form>
      <BarcodeScanner onRead={(isbn) => void search(isbn, true)} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {found?.length === 0 && <p className="empty">Não achei esse livro. Você pode preencher à mão.</p>}
      <ul className="rows">
        {found?.map((b, i) => (
          <li key={i}>
            <button className="row" onClick={() => setChosen(b)}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <small>{b.author}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button className="button quiet" onClick={() => setChosen(BLANK)}>
        Preencher à mão
      </button>
    </section>
  );
}
