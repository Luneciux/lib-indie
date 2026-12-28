"use client";

import { useEffect, useState } from "react";

/** Baixa o áudio só quando alguém toca, e inteiro: o iPhone não toca áudio servido em partes por este app. */
export function AudioPlayer({ src }: { src: string }) {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const load = async () => {
    setState("loading");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(String(response.status));
      setUrl(URL.createObjectURL(await response.blob()));
    } catch {
      setState("failed");
    }
  };

  if (url) return <audio src={url} controls autoPlay />;
  return (
    <button type="button" className="button quiet small play" onClick={load} disabled={state === "loading"}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M8 5l11 7-11 7z" />
      </svg>
      {state === "loading" ? "Abrindo…" : state === "failed" ? "Não abriu, tentar de novo" : "Ouvir a opinião"}
    </button>
  );
}
