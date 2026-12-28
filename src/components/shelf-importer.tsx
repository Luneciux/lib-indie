"use client";

import { useCallback, useState } from "react";
import { addScannedBooks } from "@/app/actions";
import { ImportError, parseShelf, SHELF_PROMPT, type ImportedBook } from "@/lib/shelf-import";
import { shrinkPhoto } from "@/lib/photo";
import { titleKey } from "@/lib/title";
import { AiPaused, Assistants, CopyPrompt, useAiPause } from "./outside-ai";
import { SwipeReview, type ReviewItem } from "./swipe-review";

type Item = ImportedBook & ReviewItem;

export function ShelfImporter({ ownedKeys, ai, paused = null }: { ownedKeys: string[]; ai: boolean; paused?: string | null }) {
  const [items, setItems] = useState<Item[] | null>(null);
  /** Primeiro um por um, depois a lista inteira para conferir antes de guardar. */
  const [swiping, setSwiping] = useState(true);
  const [answer, setAnswer] = useState("");
  const [until, setUntil] = useAiPause(paused);
  /** Se a IA do app falhar, o jeito manual já aparece aberto. */
  const [manual, setManual] = useState(false);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const change = useCallback(
    (index: number, patch: Partial<ReviewItem>) =>
      setItems((all) => all?.map((item, i) => (i === index ? { ...item, ...patch } : item)) ?? null),
    [],
  );

  const show = (text: string) => {
    setError("");
    try {
      const owned = new Set(ownedKeys);
      setItems(
        parseShelf(text).map((b) => {
          const has = owned.has(titleKey(b.title));
          return { ...b, owned: has, keep: !has };
        }),
      );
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
        <p>Use a que você já tem, na mesma mensagem.</p>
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
