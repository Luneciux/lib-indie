"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { addScannedBooks } from "@/app/actions";
import type { FoundBook } from "@/lib/book-search";
import type { ScannedBook } from "@/lib/shelf-scan";
import { titleKey } from "@/lib/title";

type Item = { title: string; author: string; sure: boolean; owned: boolean; keep: boolean; coverUrl: string | null };

const MAX_EDGE = 2500;

/** Reduz a foto no celular: envia mais rápido e continua legível. */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("canvas"))), "image/jpeg", 0.85),
  );
}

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

export function ShelfScanner({ ownedKeys }: { ownedKeys: string[] }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState<"idle" | "reading" | "saving">("idle");
  const [error, setError] = useState("");
  const latest = useRef(0);

  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);

  const change = (index: number, patch: Partial<Item>) =>
    setItems((all) => all?.map((item, i) => (i === index ? { ...item, ...patch } : item)) ?? null);

  const loadCovers = async (books: Item[], run: number) => {
    const queue = books.map((book, index) => ({ book, index })).filter(({ book }) => book.keep);
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const coverUrl = await findCover(next.book);
        if (latest.current !== run) return;
        if (coverUrl) change(next.index, { coverUrl });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  };

  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const run = ++latest.current;
    setError("");
    setItems(null);
    setStatus("reading");
    setPreview(URL.createObjectURL(file));
    try {
      const jpeg = await toJpeg(file).catch(() => null);
      if (!jpeg) return setError("Não consegui abrir essa foto. Tente outra.");
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "image/jpeg" },
        body: jpeg,
      });
      const data = (await response.json()) as { books?: ScannedBook[]; error?: string };
      if (!data.books) return setError(data.error ?? "Não consegui ler a foto.");
      const owned = new Set(ownedKeys);
      const books = data.books.map((b) => {
        const has = owned.has(titleKey(b.title));
        return { ...b, owned: has, keep: !has, coverUrl: null };
      });
      setItems(books);
      void loadCovers(books, run);
    } catch {
      setError("A conexão caiu durante a leitura. Tente de novo.");
    } finally {
      setStatus("idle");
    }
  };

  const kept = items?.filter((i) => i.keep && i.title.trim()) ?? [];

  const save = async () => {
    latest.current++;
    setStatus("saving");
    const result = await addScannedBooks(kept.map(({ title, author, coverUrl }) => ({ title, author, coverUrl })));
    if (result?.error) {
      setError(result.error);
      setStatus("idle");
    }
  };

  return (
    <section className="scanner">
      {preview && (
        <div className={status === "reading" ? "photo reading" : "photo"}>
          <img src={preview} alt="Foto da estante" />
        </div>
      )}
      {status === "reading" ? (
        <p role="status" className="hint">
          Lendo as lombadas. Pode levar até um minuto.
        </p>
      ) : (
        <label className={`button ${items ? "quiet" : "main"}`}>
          {items || error ? "Usar outra foto" : "Tirar ou escolher foto"}
          <input type="file" accept="image/*" onChange={read} className="sr" />
        </label>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!items && status === "idle" && !error && (
        <p className="hint">
          Fotografe uma prateleira por vez, de frente e com boa luz. A foto é usada só para a leitura e não fica guardada no app.
        </p>
      )}
      {items?.length === 0 && <p className="empty">Não achei livros nessa foto.</p>}
      {items && items.length > 0 && (
        <>
          <h2>Confira os {items.length} livros da foto</h2>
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
          <button className="button main sticky" onClick={save} disabled={!kept.length || status === "saving"}>
            {status === "saving" ? "Guardando…" : `Pôr ${kept.length} ${kept.length === 1 ? "livro" : "livros"} na estante`}
          </button>
        </>
      )}
    </section>
  );
}
