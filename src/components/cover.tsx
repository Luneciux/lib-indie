"use client";

import { useEffect, useRef, useState } from "react";
import { coverSrc } from "@/lib/covers";

const TINTS = ["#dfe6dc", "#f0ddd2", "#d9e2ec", "#efe6cf", "#e4dcea", "#d5e5e4", "#ecd9dd"];

const tint = (title: string) => {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return TINTS[hash % TINTS.length]!;
};

/** Capa do livro. Sem imagem (ou com imagem quebrada), desenha uma com título e autor. */
export function Cover({ title, author, url }: { title: string; author: string; url: string | null }) {
  // Guarda qual endereço falhou: ao trocar a capa, a nova tem a chance dela.
  const [broken, setBroken] = useState<string | null>(null);
  const image = useRef<HTMLImageElement>(null);

  // A imagem pode ter falhado antes de o React assumir a página.
  useEffect(() => {
    const el = image.current;
    if (el?.complete && el.naturalWidth === 0) setBroken(url);
  }, [url]);

  // O desenho fica por baixo da imagem: enquanto ela carrega, já dá para saber que livro é.
  return (
    <span className="cover" style={{ background: tint(title) }} aria-hidden>
      <b>{title}</b>
      <small>{author}</small>
      {url && broken !== url && (
        <img ref={image} src={coverSrc(url)} alt="" loading="lazy" onError={() => setBroken(url)} />
      )}
    </span>
  );
}
