"use client";

import { useEffect, useState, useTransition } from "react";
import { setCover } from "@/app/actions";
import { coverSrc } from "@/lib/covers";
import { useCloseSheet } from "./sheet";

export function CoverPicker({ bookId, current }: { bookId: string; current: string | null }) {
  const [covers, setCovers] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  /** O número da contracapa, já enviado. Vazio procura pelo título. */
  const [isbn, setIsbn] = useState("");
  const [saving, start] = useTransition();
  const close = useCloseSheet();

  useEffect(() => {
    const request = new AbortController();
    setCovers(null);
    setError("");
    fetch(`/api/covers?${new URLSearchParams({ book: bookId, ...(isbn && { isbn }) })}`, { signal: request.signal })
      .then((response) => response.json())
      .then((data: { covers?: string[]; error?: string }) => {
        setCovers(data.covers ?? []);
        setError(data.error ?? "");
      })
      .catch(() => {
        if (!request.signal.aborted) setError("Sem conexão. Tente de novo.");
      });
    return () => request.abort();
  }, [bookId, isbn]);

  const choose = (url: string | null) =>
    start(async () => {
      const result = await setCover(bookId, url);
      if (result.error) setError(result.error);
      else close?.();
    });

  return (
    <>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hint" role="status">
          {!covers
            ? "Procurando capas…"
            : covers.length
              ? "Toque na capa igual à sua."
              : "Não achei imagens deste livro. Tente pelo ISBN."}
        </p>
      )}
      <ul className="covers" aria-busy={saving}>
        {covers?.map((url, i) => (
          <li key={url}>
            <button aria-label={`Usar a capa ${i + 1}`} aria-pressed={url === current} disabled={saving} onClick={() => choose(url)}>
              <img
                src={coverSrc(url)}
                alt=""
                loading="lazy"
                onError={() => setCovers((all) => all?.filter((c) => c !== url) ?? null)}
              />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          setIsbn(String(new FormData(e.currentTarget).get("isbn")).trim());
        }}
      >
        <label>
          ISBN
          <input name="isbn" inputMode="numeric" maxLength={20} placeholder="978…" autoComplete="off" />
        </label>
        <p className="hint">É o número do código de barras, na contracapa. Acha a edição certa.</p>
        <button className="button quiet">Procurar pelo ISBN</button>
      </form>
      {current && (
        <button className="button quiet" disabled={saving} onClick={() => choose(null)}>
          Usar sem imagem
        </button>
      )}
    </>
  );
}
