"use client";

import { useEffect, useState, useTransition } from "react";
import { setCover } from "@/app/actions";
import { coverSrc } from "@/lib/covers";
import { useCloseSheet } from "./sheet";

export function CoverPicker({ bookId, current }: { bookId: string; current: string | null }) {
  const [covers, setCovers] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const close = useCloseSheet();

  useEffect(() => {
    const request = new AbortController();
    fetch(`/api/covers?book=${bookId}`, { signal: request.signal })
      .then((response) => response.json())
      .then((data: { covers?: string[]; error?: string }) => {
        setCovers(data.covers ?? []);
        setError(data.error ?? "");
      })
      .catch(() => {
        if (!request.signal.aborted) setError("Sem conexão. Tente de novo.");
      });
    return () => request.abort();
  }, [bookId]);

  const choose = (url: string | null) =>
    start(async () => {
      const result = await setCover(bookId, url);
      if (result.error) setError(result.error);
      else close?.();
    });

  if (error)
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  if (!covers) return <p role="status">Procurando capas…</p>;
  return (
    <>
      <p className="hint">
        {covers.length ? "Toque na capa igual à sua." : "Não achei imagens deste livro. Confira se o título está certo."}
      </p>
      <ul className="covers" aria-busy={saving}>
        {covers.map((url, i) => (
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
      {current && (
        <button className="button quiet" disabled={saving} onClick={() => choose(null)}>
          Usar sem imagem
        </button>
      )}
    </>
  );
}
