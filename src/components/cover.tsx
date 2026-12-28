"use client";

import { useEffect, useRef, useState } from "react";
import { findBook, fitBook } from "@/lib/cover-trim";
import { coverSrc } from "@/lib/covers";

const TINTS = ["#dfe6dc", "#f0ddd2", "#d9e2ec", "#efe6cf", "#e4dcea", "#d5e5e4", "#ecd9dd"];

const tint = (title: string) => {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return TINTS[hash % TINTS.length]!;
};

type Fit = ReturnType<typeof fitBook> | null;
/** A mesma capa aparece em várias telas: a conta é feita uma vez por endereço. */
const fits = new Map<string, Fit>();

/** Foto de loja vem com margem branca em volta do livro. Aqui ela sai, sem mexer na imagem guardada. */
function fitOf(url: string, image: HTMLImageElement): Fit {
  const known = fits.get(url);
  if (known !== undefined) return known;
  const { naturalWidth: w, naturalHeight: h } = image;
  let fit: Fit = null;
  try {
    const scale = Math.min(1, 160 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const paint = canvas.getContext("2d", { willReadFrequently: true })!;
    paint.fillStyle = "#fff";
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.drawImage(image, 0, 0, canvas.width, canvas.height);
    const box = findBook(paint.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    fit = box && fitBook(box, w, h);
  } catch {
    // O navegador não deixa ler imagem de outro site, como as do Google. Ela fica centralizada, como veio.
  }
  fits.set(url, fit);
  return fit;
}

/** Capa do livro. Sem imagem (ou com imagem quebrada), desenha uma com título e autor. */
export function Cover({ title, author, url }: { title: string; author: string; url: string | null }) {
  // Guarda qual endereço falhou: ao trocar a capa, a nova tem a chance dela.
  const [broken, setBroken] = useState<string | null>(null);
  const [fit, setFit] = useState<{ url: string; style: Fit } | null>(null);
  const image = useRef<HTMLImageElement>(null);

  const measure = (el: HTMLImageElement) => {
    if (url && el.naturalWidth) setFit({ url, style: fitOf(url, el) });
  };

  // A imagem pode ter chegado ou falhado antes de o React assumir a página.
  useEffect(() => {
    const el = image.current;
    if (!el?.complete) return;
    if (el.naturalWidth === 0) setBroken(url);
    else if (url) setFit({ url, style: fitOf(url, el) });
  }, [url]);

  const trimmed = fit?.url === url ? fit.style : null;
  // O desenho fica por baixo da imagem: enquanto ela carrega, já dá para saber que livro é.
  return (
    <span className="cover" style={{ background: tint(title) }} aria-hidden>
      <b>{title}</b>
      <small>{author}</small>
      {url && broken !== url && (
        <img ref={image} src={coverSrc(url)} alt="" loading="lazy" className={trimmed ? "trimmed" : undefined} style={trimmed ?? undefined} onLoad={(e) => measure(e.currentTarget)} onError={() => setBroken(url)} />
      )}
    </span>
  );
}
