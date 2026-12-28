"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { findBook } from "@/lib/cover-trim";
import { openPhoto, straighten, turn } from "@/lib/photo";
import { isFrame, type Point, type Quad } from "@/lib/warp";

const CORNERS = ["de cima, à esquerda", "de cima, à direita", "de baixo, à direita", "de baixo, à esquerda"];
const START: Quad = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
];
const WHOLE: Quad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];
const ARROWS: Record<string, Point> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };

/** Já começa em volta do livro quando o fundo é liso. */
function guess(photo: HTMLCanvasElement, start: Quad): Quad {
  const small = document.createElement("canvas");
  const scale = 160 / Math.max(photo.width, photo.height);
  small.width = Math.max(1, Math.round(photo.width * scale));
  small.height = Math.max(1, Math.round(photo.height * scale));
  const paint = small.getContext("2d")!;
  paint.drawImage(photo, 0, 0, small.width, small.height);
  const box = findBook(paint.getImageData(0, 0, small.width, small.height).data, small.width, small.height);
  if (!box) return start;
  const [r, b] = [box.x + box.w, box.y + box.h];
  return [{ x: box.x, y: box.y }, { x: r, y: box.y }, { x: r, y: b }, { x: box.x, y: b }];
}

type Props = { file: Blob; /** Imagem pronta, colada ou de catálogo: começa inteira, para não cortar nada sem querer. */ whole: boolean; saving: boolean; onDone: (photo: Blob) => void; onCancel: () => void };

/** Ajuste da foto da capa: leva os quatro cantos até os do livro, e a capa sai recortada e reta. */
export function PhotoAdjust({ file, whole, saving, onDone, onCancel }: Props) {
  const [photo, setPhoto] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [quad, setQuad] = useState<Quad>(START);
  const [held, setHeld] = useState<number | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const grip = useRef<Point>({ x: 0, y: 0 });

  const put = (canvas: HTMLCanvasElement) => {
    setPhoto({ canvas, url: canvas.toDataURL("image/jpeg", 0.85) });
    setQuad(guess(canvas, whole ? WHOLE : START));
  };
  useEffect(() => {
    let gone = false;
    openPhoto(file).then(
      (canvas) => !gone && put(canvas),
      () => !gone && setError("Essa foto não abriu. Tente outra."),
    );
    return () => {
      gone = true;
    };
  }, [file]); // Colar outra imagem com o ajuste aberto troca a foto.

  // A prévia espera o dedo sair do canto.
  const fine = isFrame(quad);
  useEffect(() => {
    if (photo && fine && held === null) setPreview(straighten(photo.canvas, quad, 240).toDataURL("image/jpeg", 0.8));
  }, [photo, quad, fine, held]);

  const move = (i: number, to: Point) =>
    setQuad((q) => q.map((p, n) => (n === i ? { x: Math.min(1, Math.max(0, to.x)), y: Math.min(1, Math.max(0, to.y)) } : p)) as Quad);
  const place = (e: PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
  };
  const down = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = place(e);
    // O canto não pula para baixo do dedo: anda junto com ele.
    grip.current = { x: quad[i]!.x - at.x, y: quad[i]!.y - at.y };
    setHeld(i);
  };
  const drag = (i: number) => (e: PointerEvent) => {
    if (held !== i) return;
    const at = place(e);
    move(i, { x: at.x + grip.current.x, y: at.y + grip.current.y });
  };
  const nudge = (i: number) => (e: KeyboardEvent) => {
    const by = ARROWS[e.key];
    if (!by) return;
    e.preventDefault();
    move(i, { x: quad[i]!.x + by.x * 0.01, y: quad[i]!.y + by.y * 0.01 });
  };
  const finish = async () => {
    if (!photo) return;
    setBusy(true);
    try {
      const canvas = straighten(photo.canvas, quad);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
      if (blob) onDone(blob);
      else setError("Não deu para usar essa foto. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  const points = quad.map((p) => `${p.x * 100},${p.y * 100}`).join(" ");
  const corner = held === null ? null : quad[held]!;
  return (
    <div className="adjust">
      <p className="hint">Arraste cada canto até o canto do livro. A capa sai recortada e reta.</p>
      {photo ? (
        <div className="stage" ref={stage} style={{ aspectRatio: `${photo.canvas.width} / ${photo.canvas.height}`, maxWidth: `calc(40dvh * ${photo.canvas.width / photo.canvas.height})` }}>
          <img src={photo.url} alt="Foto da capa" draggable={false} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <path d={`M0 0H100V100H0Z M${points.replaceAll(" ", " L")}Z`} fillRule="evenodd" />
            <polygon points={points} className={fine ? undefined : "bad"} />
          </svg>
          {quad.map((p, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Canto ${CORNERS[i]}`}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
              onPointerDown={down(i)}
              onPointerMove={drag(i)}
              onPointerUp={() => setHeld(null)}
              onPointerCancel={() => setHeld(null)}
              onKeyDown={nudge(i)}
            />
          ))}
          {corner && (
            <i
              className={`loupe ${corner.x < 0.5 ? "right" : "left"}`}
              style={{ backgroundImage: `url(${photo.url})`, ...loupe(corner, stage.current) }}
              aria-hidden
            />
          )}
        </div>
      ) : (
        !error && <p role="status">Abrindo a foto…</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {photo && (
        <>
          <div className="result">
            {preview && <img src={preview} alt="Como a capa vai ficar" />}
            <div>
              <button type="button" className="button quiet small" onClick={() => put(turn(photo.canvas))}>
                Girar
              </button>
              <button type="button" className="button quiet small" onClick={() => setQuad(WHOLE)}>
                Foto inteira
              </button>
            </div>
          </div>
          {!fine && (
            <p className="error" role="alert">
              Os cantos se cruzaram. Leve cada um para o seu lado do livro.
            </p>
          )}
        </>
      )}
      <div className="pair">
        <button type="button" className="button quiet" onClick={onCancel} disabled={saving || busy}>
          Voltar
        </button>
        <button type="button" className="button main" onClick={finish} disabled={!photo || !fine || saving || busy}>
          {saving || busy ? "Guardando…" : "Usar esta capa"}
        </button>
      </div>
    </div>
  );
}

/** Lupa do canto, porque o dedo tapa justamente o lugar que importa. */
const LOUPE = 96;
function loupe(at: Point, stage: HTMLElement | null) {
  const zoom = 2.5;
  const [w, h] = [(stage?.clientWidth ?? 0) * zoom, (stage?.clientHeight ?? 0) * zoom];
  return { backgroundSize: `${w}px ${h}px`, backgroundPosition: `${LOUPE / 2 - at.x * w}px ${LOUPE / 2 - at.y * h}px` };
}
