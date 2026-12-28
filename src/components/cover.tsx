"use client";

import { useEffect, useRef, useState } from "react";

const PALETTE = [
  ["#1f5f6b", "#f4f1de"],
  ["#c8452f", "#fff4e6"],
  ["#e8b019", "#2a2410"],
  ["#33456f", "#e8edf9"],
  ["#5b7f3a", "#f6fbe9"],
  ["#7a3e5d", "#fdeef5"],
  ["#d9dee3", "#1d2733"],
];

const colors = (title: string) => {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return PALETTE[hash % PALETTE.length]!;
};

/** Capa do livro. Sem imagem (ou com imagem quebrada), desenha uma com título e autor. */
export function Cover({ title, author, url }: { title: string; author: string; url: string | null }) {
  const [broken, setBroken] = useState(false);
  const image = useRef<HTMLImageElement>(null);

  // A imagem pode ter falhado antes de o React assumir a página.
  useEffect(() => {
    const el = image.current;
    if (el?.complete && el.naturalWidth === 0) setBroken(true);
  }, []);

  if (url && !broken)
    return (
      <span className="cover">
        <img ref={image} src={url} alt="" loading="lazy" onError={() => setBroken(true)} />
      </span>
    );

  const [background, color] = colors(title);
  return (
    <span className="cover drawn" style={{ background, color }} aria-hidden>
      <b>{title}</b>
      <small>{author}</small>
    </span>
  );
}
