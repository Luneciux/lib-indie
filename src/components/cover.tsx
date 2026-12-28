"use client";

import { useEffect, useRef, useState } from "react";
import { findBook, fitBook, WHOLE, type Box } from "@/lib/cover-trim";
import { coverSrc } from "@/lib/covers";

const TINTS = ["#dfe6dc", "#f0ddd2", "#d9e2ec", "#efe6cf", "#e4dcea", "#d5e5e4", "#ecd9dd"];

const tint = (title: string) => {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return TINTS[hash % TINTS.length]!;
};

type Seen = { url: string; box: Box; width: number; height: number };
/** A mesma capa aparece em várias telas: a conta é feita uma vez por endereço. */
const known = new Map<string, Seen>();

/** Foto de loja vem com margem branca em volta do livro. Aqui ela sai, sem mexer na imagem guardada. */
function look(url: string, image: HTMLImageElement): Seen {
  const before = known.get(url);
  if (before) return before;
  const { naturalWidth: width, naturalHeight: height } = image;
  let box: Box | null = null;
  try {
    const scale = Math.min(1, 160 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const paint = canvas.getContext("2d", { willReadFrequently: true })!;
    paint.fillStyle = "#fff";
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.drawImage(image, 0, 0, canvas.width, canvas.height);
    box = findBook(paint.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  } catch {
    // O navegador não deixa ler imagem de outro site, como as do Google. Ela entra inteira, com a margem que tiver.
  }
  const seen = { url, box: box ?? WHOLE, width, height };
  known.set(url, seen);
  return seen;
}

type Props = { title: string; author: string; url: string | null; /** Mostra na proporção do próprio livro, em vez da das prateleiras. */ natural?: boolean };

/** Capa do livro. Sem imagem (ou com imagem quebrada), desenha uma com título e autor. */
export function Cover({ title, author, url, natural }: Props) {
  // Guarda qual endereço falhou: ao trocar a capa, a nova tem a chance dela.
  const [broken, setBroken] = useState<string | null>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const image = useRef<HTMLImageElement>(null);

  const measure = (el: HTMLImageElement) => {
    if (url && el.naturalWidth) setSeen(look(url, el));
  };

  // A imagem pode ter chegado ou falhado antes de o React assumir a página.
  useEffect(() => {
    const el = image.current;
    if (!el?.complete) return;
    if (el.naturalWidth === 0) setBroken(url);
    else if (url) setSeen(look(url, el));
  }, [url]);

  const fit = seen && seen.url === url ? fitBook(seen.box, seen.width, seen.height, natural) : null;
  // O desenho fica por baixo da imagem: enquanto ela carrega, já dá para saber que livro é.
  return (
    <span className="cover" style={{ background: tint(title), aspectRatio: natural && fit ? fit.ratio : undefined }} aria-hidden>
      <b>{title}</b>
      <small>{author}</small>
      {url && broken !== url && (
        <img ref={image} src={coverSrc(url)} alt="" loading="lazy" className={fit ? "fitted" : undefined} style={fit?.image} onLoad={(e) => measure(e.currentTarget)} onError={() => setBroken(url)} />
      )}
    </span>
  );
}
