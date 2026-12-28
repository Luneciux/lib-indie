"use client";

import { useState } from "react";
import type { OwnedBook } from "@/lib/owned";
import { ImportError, parseShelf, SHELF_PROMPT, type ImportedBook } from "@/lib/shelf-import";
import { shrinkPhoto } from "@/lib/photo";
import { ImportReview } from "./import-review";
import { AiPaused, Assistants, CopyPrompt, useAiPause } from "./outside-ai";

export function ShelfImporter({ owned, ai, paused = null }: { owned: OwnedBook[]; ai: boolean; paused?: string | null }) {
  const [books, setBooks] = useState<ImportedBook[] | null>(null);
  const [answer, setAnswer] = useState("");
  const [until, setUntil] = useAiPause(paused);
  /** Se a IA do app falhar, o jeito manual já aparece aberto. */
  const [manual, setManual] = useState(false);
  const [reading, setReading] = useState(false);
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

  const fail = (message: string) => {
    setError(message);
    setManual(true);
  };

  const sendPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setReading(true);
    try {
      const response = await fetch("/api/foto", {
        method: "POST",
        headers: { "content-type": "image/jpeg" },
        body: await shrinkPhoto(file),
      });
      const data = (await response.json()) as { answer?: string; error?: string; until?: string };
      if (response.ok) show(data.answer ?? "");
      else if (data.until) setUntil(data.until);
      else fail(data.error ?? "A IA não conseguiu ler a foto.");
    } catch {
      fail("Não deu para ler a foto agora. Tente de novo, ou use a sua própria IA.");
    }
    setReading(false);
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

  const byHand = (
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

  if (!ai) return byHand;
  if (until)
    return (
      <section className="scanner">
        <AiPaused until={until}>Enquanto isso, dá para usar a sua própria IA, aqui embaixo.</AiPaused>
        {byHand}
      </section>
    );
  return (
    <section className="scanner">
      <div className="card">
        <h2>Fotografe uma prateleira</h2>
        <p>De frente, com boa luz e as lombadas legíveis. A IA lê a foto, e você confere os livros um por um.</p>
        <label className="button main file" aria-busy={reading}>
          {reading ? "Lendo a foto…" : "Tirar ou escolher a foto"}
          <input type="file" accept="image/*" disabled={reading} onChange={(e) => sendPhoto(e.target.files?.[0])} />
        </label>
        {problem}
      </div>
      <details open={manual} onToggle={(e) => setManual(e.currentTarget.open)}>
        <summary>Prefiro usar a minha própria IA</summary>
        {byHand}
      </details>
    </section>
  );
}
