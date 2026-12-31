"use client";

import { useState } from "react";
import type { OwnedBook } from "@/lib/owned";
import { ImportError, parseShelf, SHELF_PROMPT, type ImportedBook } from "@/lib/shelf-import";
import { ImportReview } from "./import-review";
import { Assistants, CopyPrompt } from "./outside-ai";

export function ShelfImporter({ owned }: { owned: OwnedBook[] }) {
  const [books, setBooks] = useState<ImportedBook[] | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");

  const show = (text: string) => {
    setError("");
    try {
      setBooks(parseShelf(text));
    } catch (failure) {
      if (!(failure instanceof ImportError)) throw failure;
      setError(failure.message);
    }
  };

  const problem = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );

  if (books)
    return (
      <ImportReview
        books={books}
        owned={owned}
        swipe
        empty="A IA não achou livros nessa foto. Tente mais perto e com mais luz."
        again="Importar outra foto"
        onRestart={() => {
          setBooks(null);
          setAnswer("");
        }}
      />
    );

  return (
    <ol className="steps">
      <li className="card">
        <h2>Fotografe uma prateleira</h2>
        <p>De frente, com boa luz e as lombadas legíveis. Uma prateleira por foto funciona melhor.</p>
      </li>
      <li className="card">
        <h2>Copie o prompt</h2>
        <CopyPrompt prompt={SHELF_PROMPT} />
      </li>
      <li className="card">
        <h2>Mande a foto e o prompt para uma IA</h2>
        <p>Na mesma mensagem. O Gemini é o que melhor leu as lombadas até agora.</p>
        <Assistants />
      </li>
      <li className="card">
        <h2>Cole a resposta</h2>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            show(answer);
          }}
        >
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={5}
            required
            spellCheck={false}
            aria-label="Resposta da IA"
            placeholder='[{"titulo": "Dom Casmurro", …'
          />
          {problem}
          <button className="button main">Ver os livros</button>
        </form>
      </li>
    </ol>
  );
}
