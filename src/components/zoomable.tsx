"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const MIN = 0.4;
const MAX = 1.6;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

/** Área que rola para os lados e aproxima. Abre com o desenho inteiro cabendo na largura. */
export function Zoomable({ width, children }: { width: number; children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  const fit = () => setZoom(clamp(Math.min(1, area.current!.clientWidth / width)));
  useEffect(fit, [width]);

  // Aproximar mantém no meio o que já estava no meio.
  const middle = useRef(0.5);
  const step = (by: number) => {
    const el = area.current!;
    middle.current = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth;
    setZoom((z) => clamp(z * by));
  };
  useEffect(() => {
    const el = area.current!;
    el.scrollLeft = middle.current * el.scrollWidth - el.clientWidth / 2;
  }, [zoom]);

  return (
    <div className="zoomable">
      <div className="zoom-bar">
        <button type="button" className="round" aria-label="Afastar" disabled={zoom <= MIN} onClick={() => step(1 / 1.25)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M5 12h14" />
          </svg>
        </button>
        <button type="button" className="button quiet" onClick={fit}>
          Ver inteiro
        </button>
        <button type="button" className="round" aria-label="Aproximar" disabled={zoom >= MAX} onClick={() => step(1.25)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>
      <div className="zoom-area" ref={area}>
        <div className="zoom-content" style={{ width, zoom, "--zoom": zoom } as CSSProperties}>
          {children}
        </div>
      </div>
    </div>
  );
}
