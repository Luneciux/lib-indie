"use client";

import { useCallback, useState, type FormEvent } from "react";
import { addScannedBooks } from "@/app/actions";
import { ImportError, parseShelf, SHELF_PROMPT, type ImportedBook } from "@/lib/shelf-import";
import { titleKey } from "@/lib/title";
import { SwipeReview, type ReviewItem } from "./swipe-review";

type Item = ImportedBook & ReviewItem;

const ASSISTANTS = [
  { name: "Gemini", url: "https://gemini.google.com/app" },
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
];

export function ShelfImporter({ ownedKeys }: { ownedKeys: string[] }) {
  const [items, setItems] = useState<Item[] | null>(null);
  /** Primeiro um por um, depois a lista inteira para conferir antes de guardar. */
  const [swiping, setSwiping] = useState(true);
  const [answer, setAnswer] = useState("");
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const change = useCallback(
    (index: number, patch: Partial<ReviewItem>) =>
      setItems((all) => all?.map((item, i) => (i === index ? { ...item, ...patch } : item)) ?? null),
    [],
  );

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(SHELF_PROMPT);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  };

  const read = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const owned = new Set(ownedKeys);
      setItems(
        parseShelf(answer).map((b) => {
          const has = owned.has(titleKey(b.title));
          return { ...b, owned: has, keep: !has };
        }),
      );
    } catch (failure) {
      if (!(failure instanceof ImportError)) throw failure;
      setError(failure.message);
    }
  };

  const restart = () => {
    setItems(null);
    setSwiping(true);
    setAnswer("");
    setError("");
  };

  const kept = items?.filter((i) => i.keep && i.title.trim()) ?? [];

  const save = async () => {
    setSaving(true);
    const result = await addScannedBooks(kept.map(({ title, author, genre, themes, coverUrl }) => ({ title, author, genre, themes, coverUrl })));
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

  if (items?.length && swiping)
    return (
      <section className="scanner">
        <SwipeReview items={items} onChange={change} onDone={() => setSwiping(false)} />
      </section>
    );

  if (items)
    return (
      <section className="scanner">
        {items.length === 0 ? (
          <p className="empty">A IA não achou livros nessa foto. Tente mais perto e com mais luz.</p>
        ) : (
          <>
            <h2>
              {kept.length} de {items.length} {items.length === 1 ? "livro vai" : "livros vão"} para a estante
            </h2>
            <p className="hint">Desmarque o que não deve entrar.</p>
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
                    <input value={item.title} onChange={(e) => change(i, { title: e.target.value, coverUrl: undefined })} aria-label="Título" />
                    <input value={item.author} onChange={(e) => change(i, { author: e.target.value, coverUrl: undefined })} aria-label="Autor" placeholder="Autor" />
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
        {items.length > 0 && (
          <button className="link" onClick={() => setSwiping(true)}>
            Rever um por um
          </button>
        )}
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
