"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { badgeFile, drawBadge, photoSize, SHAPES, type Place, type Shape, type Shared } from "@/lib/badge-draw";
import { openPhoto } from "@/lib/photo";
import { save, sharesImages } from "@/lib/send-image";

const MIDDLE: Place = { x: 0.5, y: 0.5, zoom: 1 };
const inside = (n: number) => Math.min(1, Math.max(0, n));

/** Monta a imagem da badge com uma foto do momento. Nada é enviado ao app: a foto fica no aparelho. */
export function BadgeSharer({ badge, note }: { badge: Shared; /** A última lembrança dela, que só entra se a pessoa pedir. */ note: string }) {
  const [shape, setShape] = useState<Shape>("story");
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [place, setPlace] = useState(MIDDLE);
  const [caption, setCaption] = useState("");
  const [font, setFont] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; from: Place } | null>(null);
  const scene = { badge, shape, photo, place, caption, font };

  useEffect(() => {
    const family = getComputedStyle(document.body).fontFamily;
    Promise.all([500, 800].map((w) => document.fonts.load(`${w} 40px ${family}`)))
      .catch(() => {})
      .then(() => setFont(family));
    setCanShare(sharesImages());
  }, []);
  useEffect(() => {
    if (font && canvas.current) drawBadge(canvas.current, { badge, shape, photo, place, caption, font });
  }, [badge, shape, photo, place, caption, font]);

  const pick = async (file?: File) => {
    if (!file) return;
    setMessage("");
    try {
      setPhoto(await openPhoto(file, 2400));
      setPlace(MIDDLE);
    } catch {
      setMessage("Essa foto não abriu. Tente outra.");
    }
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const start = drag.current;
    if (!start || !photo) return;
    const { width, height } = e.currentTarget;
    const scale = width / e.currentTarget.clientWidth;
    const size = photoSize(photo, height, start.from.zoom);
    // Sem sobra em um lado, a foto não anda para ele.
    const [spareX, spareY] = [size.w - width, size.h - height];
    setPlace({
      ...start.from,
      x: spareX > 1 ? inside(start.from.x - ((e.clientX - start.x) * scale) / spareX) : start.from.x,
      y: spareY > 1 ? inside(start.from.y - ((e.clientY - start.y) * scale) / spareY) : start.from.y,
    });
  };
  const send = async (share: boolean) => {
    setBusy(true);
    setMessage("");
    try {
      const file = await badgeFile(scene, "badge.jpg");
      if (share) await navigator.share({ files: [file] });
      else {
        save(file);
        setMessage("Imagem baixada.");
      }
    } catch (error) {
      // Fechar a janela de compartilhar não é erro.
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage(share ? "Não deu para abrir o compartilhamento. Tente baixar." : "Não deu para gerar a imagem. Tente de novo.");
    }
    setBusy(false);
  };
  const input = (camera: boolean) => (
    <input
      type="file"
      accept="image/*"
      capture={camera ? "environment" : undefined}
      onChange={(e) => {
        void pick(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return (
    <div className="badge-share">
      <div className="chips" role="group" aria-label="Formato">
        {SHAPES.map((s) => (
          <button key={s.value} type="button" aria-pressed={shape === s.value} onClick={() => setShape(s.value)}>
            {s.label}
          </button>
        ))}
      </div>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Imagem da badge ${badge.name}${photo ? ", com a sua foto" : ""}`}
        className={photo ? "held" : undefined}
        onPointerDown={(e) => {
          if (!photo) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, from: place };
        }}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      <div className="form">
        <div className="pair">
          <label className="button quiet file">
            Tirar foto
            {input(true)}
          </label>
          <label className="button quiet file">
            {photo ? "Trocar a foto" : "Escolher foto"}
            {input(false)}
          </label>
        </div>
        {photo ? (
          <label>
            Arraste a foto para ajustar. Tamanho
            <input type="range" min={1} max={3} step={0.02} value={place.zoom} onChange={(e) => setPlace({ ...place, zoom: Number(e.target.value) })} />
          </label>
        ) : (
          <p className="hint">Ponha uma foto do momento. Ela não sai do seu aparelho até você compartilhar.</p>
        )}
        <label>
          Escreva na imagem, se quiser
          <input value={caption} maxLength={140} onChange={(e) => setCaption(e.target.value)} placeholder="Como foi" autoComplete="off" />
        </label>
        {note && caption !== note.slice(0, 140) && (
          <button type="button" className="link" onClick={() => setCaption(note.slice(0, 140))}>
            Usar a minha lembrança
          </button>
        )}
        {canShare && (
          <button type="button" className="button main" disabled={busy || !font} onClick={() => send(true)}>
            Compartilhar
          </button>
        )}
        <button type="button" className={canShare ? "button quiet" : "button main"} disabled={busy || !font} onClick={() => send(false)}>
          Baixar imagem
        </button>
        {canShare && <p className="hint">Na janela que abrir, escolha o Instagram.</p>}
        {message && <p role="status">{message}</p>}
      </div>
    </div>
  );
}
