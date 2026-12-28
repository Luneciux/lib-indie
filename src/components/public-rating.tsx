"use client";

import { useEffect, useState } from "react";

/** Nota dos leitores do Open Library. Chega depois, porque o site é lento, e some se não houver. */
export function PublicRating({ bookId }: { bookId: string }) {
  const [rating, setRating] = useState<{ score: number; count: number } | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/nota?livro=${bookId}`, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setRating(data?.rating ?? null))
      .catch(() => {});
    return () => abort.abort();
  }, [bookId]);
  if (!rating) return null;
  return (
    <p>
      <b className="big-score">{rating.score.toLocaleString("pt-BR")}</b>
      <small>
        Leitores do Open Library, {rating.count.toLocaleString("pt-BR")} {rating.count === 1 ? "nota" : "notas"}
      </small>
    </p>
  );
}
