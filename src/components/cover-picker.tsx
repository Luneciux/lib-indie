"use client";

import { useState, useTransition } from "react";
import { setCover } from "@/app/actions";
import { coverSrc } from "@/lib/covers";

export function CoverPicker({ bookId, current }: { bookId: string; current: string | null }) {
  const [covers, setCovers] = useState<string[] | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, start] = useTransition();

  const load = async () => {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`/api/covers?book=${bookId}`);
      const data = (await response.json()) as { covers?: string[]; error?: string };
      setCovers(data.covers ?? null);
      setMessage(data.error ?? "");
    } catch {
      setMessage("Sem conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  };

  const choose = (url: string | null) =>
    start(async () => {
      const result = await setCover(bookId, url);
      if (result.error) setMessage(result.error);
      else setCovers(null);
    });

  return (
    <div className="picker">
      {covers === null ? (
        <button className="button quiet small" onClick={load} disabled={loading}>
          {loading ? "Procurando capas…" : "Trocar capa"}
        </button>
      ) : (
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
          <div className="pair">
            {current && (
              <button className="button quiet small" disabled={saving} onClick={() => choose(null)}>
                Usar sem imagem
              </button>
            )}
            <button className="button quiet small" disabled={saving} onClick={() => setCovers(null)}>
              Cancelar
            </button>
          </div>
        </>
      )}
      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
