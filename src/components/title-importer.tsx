"use client";

import { useState } from "react";
import type { OwnedBook } from "@/lib/owned";
import { ImportError, parseTitles, type ImportedBook } from "@/lib/shelf-import";
import { ImportReview } from "./import-review";

/** Vários livros de uma vez, a partir de uma lista de títulos. */
export function TitleImporter({ owned }: { owned: OwnedBook[] }) {
  const [text, setText] = useState("");
  const [books, setBooks] = useState<ImportedBook[] | null>(null);
  const [error, setError] = useState("");

  if (books) return <ImportReview books={books} owned={owned} again="Voltar para a lista" onRestart={() => setBooks(null)} />;

  return (
    <section className="scanner">
      <form
        className="form card"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          try {
            setBooks(parseTitles(text));
          } catch (failure) {
            if (!(failure instanceof ImportError)) throw failure;
            setError(failure.message);
          }
        }}
      >
        <label>
          Um título por linha
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            required
            placeholder={"Dom Casmurro\nVidas Secas - Graciliano Ramos\nO Conto da Aia"}
          />
        </label>
        <p className="hint">Se quiser, ponha o autor depois de um traço. Sem ele, o app tenta achar.</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button main">Ver os livros</button>
      </form>
    </section>
  );
}
