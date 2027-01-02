"use client";

import { useEffect, useRef, useState } from "react";
import type { RetroBook } from "@/lib/retro";
import type { Art, Look, Slide } from "@/lib/retro-draw";
import { makeVideo, videoLength, videoSize } from "@/lib/retro-video";

type Props = {
  /** As partes que a pessoa tirou. */
  without: string[];
  slides: Slide[];
  books: RetroBook[];
  look: Look;
  font: string;
  name: string;
  /** Espera as capas que ainda estão chegando. */
  getArts: () => Promise<ReadonlyMap<string, Art>>;
  onSave: (file: File) => void;
};

/** Cria o vídeo e, com ele pronto, manda ou baixa. São dois toques porque o navegador só abre o compartilhar logo depois de um. */
export function RetroVideo({ without, slides, books, look, font, name, getArts, onSave }: Props) {
  const [works, setWorks] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [made, setMade] = useState<{ file: File; url: string } | null>(null);
  const [message, setMessage] = useState("");
  const job = useRef<AbortController | null>(null);

  useEffect(() => {
    videoSize().then((size) => setWorks(size !== null), () => setWorks(false));
    return () => job.current?.abort();
  }, []);
  useEffect(() => () => void (made && URL.revokeObjectURL(made.url)), [made]);
  // Outro período, visual ou livro: o vídeo de antes já não vale. A conta de páginas chega aos poucos e não interrompe.
  const about = [name, look, ...without, ...books.map((b) => b.id)].join();
  useEffect(() => {
    job.current?.abort();
    setMade(null);
  }, [about]);

  const create = async () => {
    const mine = new AbortController();
    job.current = mine;
    setMessage("");
    setProgress(0);
    // Sem isto a tela do celular apaga no meio, e o navegador para de gravar.
    const awake = await navigator.wakeLock?.request("screen").catch(() => null);
    try {
      const arts = await getArts();
      const file = await makeVideo({ slides, books, look, font, arts }, name, setProgress, mine.signal);
      setMade({ file, url: URL.createObjectURL(file) });
    } catch (error) {
      if (!mine.signal.aborted) {
        console.warn("Vídeo:", error);
        setMessage("Não deu para criar o vídeo neste aparelho. As imagens continuam funcionando.");
      }
    }
    void awake?.release().catch(() => {});
    if (job.current === mine) setProgress(null);
  };

  const share = async (file: File) => {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Não deu para abrir o compartilhamento. Baixe o vídeo e abra no Instagram.");
    }
  };

  if (works === null) return null;
  if (!works) return <p className="hint">Este navegador não cria o vídeo. No celular, abra no Chrome, ou no Safari de um iPhone atualizado. As imagens funcionam em todos.</p>;
  const canShare = made && navigator.canShare?.({ files: [made.file] });
  return (
    <div className="card retro-video">
      <h2>Vídeo para os stories</h2>
      {progress !== null ? (
        <>
          <progress max={1} value={progress} aria-label="Andamento do vídeo" />
          <p className="hint">Criando, {Math.round(progress * 100)}%. Deixe esta tela aberta.</p>
          <button type="button" className="link" onClick={() => job.current?.abort()}>
            Cancelar
          </button>
        </>
      ) : made ? (
        <>
          <video src={made.url} controls playsInline loop muted autoPlay aria-label="Vídeo da retrospectiva" />
          {canShare && (
            <button type="button" className="button main" onClick={() => share(made.file)}>
              Compartilhar vídeo
            </button>
          )}
          <button type="button" className={`button ${canShare ? "quiet" : "main"}`} onClick={() => onSave(made.file)}>
            Baixar vídeo
          </button>
          <p className="hint">{canShare ? "Na janela que abrir, escolha o Instagram. " : ""}Ele sai sem som, para você pôr a música que quiser lá.</p>
        </>
      ) : (
        <>
          <p className="hint">Todas as imagens com as animações, em {Math.round(videoLength(slides.length) / 1000)} segundos.</p>
          <button type="button" className="button main" disabled={!font} onClick={create}>
            Criar vídeo
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
