"use client";

import { useRef, useState, type FormEvent } from "react";
import { addScannedBooks } from "@/app/actions";
import type { FoundBook } from "@/lib/book-search";
import { ImportError, parseShelf, SHELF_PROMPT } from "@/lib/shelf-import";
import { titleKey } from "@/lib/title";

type Item = { title: string; author: string; sure: boolean; owned: boolean; keep: boolean; coverUrl: string | null };

const ASSISTANTS = [
  { name: "Gemini", url: "https://gemini.google.com/app" },
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
];

/** Procura a capa e só aceita se o título do catálogo for o mesmo. */
async function findCover(book: { title: string; author: string }): Promise<string | null> {
  try {
    const response = await fetch(`/api/search?q=${encodeURIComponent(`${book.title} ${book.author}`.trim())}`);
    if (!response.ok) return null;
    const { books } = (await response.json()) as { books: FoundBook[] };
    const key = titleKey(book.title);
    return books.find((b) => b.coverUrl && titleKey(b.title) === key)?.coverUrl ?? null;
  } catch {
    return null;
  }
}

export function ShelfImporter({ ownedKeys }: { ownedKeys: string[] }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [answer, setAnswer] = useState("");
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const change = (index: number, patch: Partial<Item>) =>
    setItems((all) => all?.map((item, i) => (i === index ? { ...item, ...patch } : item)) ?? null);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(SHELF_PROMPT);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  };

  const loadCovers = async (books: Item[], run: number) => {
    const queue = books.map((book, index) => ({ book, index })).filter(({ book }) => book.keep);
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const { book, index } = next;
        const coverUrl = await findCover(book);
        if (latest.current !== run) return;
        // Se o título foi editado enquanto a busca rodava, a capa já não serve.
        if (coverUrl)
          setItems((all) => all?.map((it, i) => (i === index && it.title === book.title ? { ...it, coverUrl } : it)) ?? null);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  };

  const read = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const owned = new Set(ownedKeys);
      const books = parseShelf(answer).map((b) => {
        const has = owned.has(titleKey(b.title));
        return { ...b, owned: has, keep: !has, coverUrl: null };
      });
      setItems(books);
      void loadCovers(books, ++latest.current);
    } catch (failure) {
      if (!(failure instanceof ImportError)) throw failure;
      setError(failure.message);
    }
  };

  const restart = () => {
    latest.current++;
    setItems(null);
    setAnswer("");
    setError("");
  };

  const kept = items?.filter((i) => i.keep && i.title.trim()) ?? [];

  const save = async () => {
    latest.current++;
    setSaving(true);
    const result = await addScannedBooks(kept.map(({ title, author, coverUrl }) => ({ title, author, coverUrl })));
    if (result?.error) {
      setError(result.error);
      setSaving(false);
    }
  };

  const problem = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );

  if (items)
    return (
      <section className="scanner">
        {items.length === 0 ? (
          <p className="empty">A IA não achou livros nessa foto. Tente mais perto e com mais luz.</p>
        ) : (
          <>
            <h2>Confira {items.length === 1 ? "o livro" : `os ${items.length} livros`} da foto</h2>
            <ul className="review">
              {items.map((item, i) => (
                <li key={i} className={item.keep ? "" : "off"}>
                  <input
                    type="checkbox"
                    checked={item.keep}
                    onChange={(e) => change(i, { keep: e.target.checked })}
                    aria-label={`Adicionar ${item.title}`}
                  />
                  <div>
                    <input value={item.title} onChange={(e) => change(i, { title: e.target.value, coverUrl: null })} aria-label="Título" />
                    <input value={item.author} onChange={(e) => change(i, { author: e.target.value })} aria-label="Autor" placeholder="Autor" />
                    {item.owned ? (
                      <small>Já está na sua estante</small>
                    ) : (
                      !item.sure && <small className="doubt">Difícil de ler, confira o título</small>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {problem}
        <button className="link" onClick={restart}>
          Importar outra foto
        </button>
        {items.length > 0 && (
          <button className="button main sticky" onClick={save} disabled={!kept.length || saving}>
            {saving ? "Guardando…" : `Pôr ${kept.length} ${kept.length === 1 ? "livro" : "livros"} na estante`}
          </button>
        )}
      </section>
    );

  return (
    <ol className="steps">
      <li className="card">
        <h2>Fotografe uma prateleira</h2>
        <p>De frente, com boa luz e as lombadas legíveis. Uma prateleira por foto funciona melhor.</p>
      </li>
      <li className="card">
        <h2>Copie o prompt</h2>
        <button className="button main" onClick={copyPrompt}>
          {copied === "ok" ? "Prompt copiado" : "Copiar prompt"}
        </button>
        {copied === "fail" && <p role="status">Não deu para copiar. Abra o texto abaixo e copie à mão.</p>}
        <details>
          <summary>Ver o prompt</summary>
          <pre>{SHELF_PROMPT}</pre>
        </details>
      </li>
      <li className="card">
        <h2>Mande a foto e o prompt para uma IA</h2>
        <p>Use a que você já tem, na mesma mensagem.</p>
        <div className="chips wrap">
          {ASSISTANTS.map((a) => (
            <a key={a.name} href={a.url} target="_blank" rel="noreferrer">
              {a.name}
            </a>
          ))}
        </div>
      </li>
      <li className="card">
        <h2>Cole a resposta</h2>
        <form className="form" onSubmit={read}>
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
