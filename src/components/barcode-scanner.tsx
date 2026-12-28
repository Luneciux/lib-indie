"use client";

import { useEffect, useRef, useState } from "react";

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorClass = { new (options: { formats: string[] }): Detector; getSupportedFormats: () => Promise<string[]> };

const detectorClass = () => (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;

/** Lê o código de barras da contracapa pela câmera. Só aparece onde o navegador sabe ler: hoje, o Chrome do Android. */
export function BarcodeScanner({ onRead }: { onRead: (isbn: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  });

  useEffect(() => {
    if (!navigator.mediaDevices) return;
    detectorClass()
      ?.getSupportedFormats()
      .then((formats) => setSupported(formats.includes("ean_13")))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer = 0;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } });
        if (stopped) return stop();
        const screen = video.current!;
        screen.srcObject = stream;
        await screen.play();
        const detector = new (detectorClass()!)({ formats: ["ean_13"] });
        const look = async () => {
          const codes = await detector.detect(screen).catch(() => []);
          if (stopped) return;
          // Outros produtos também têm esse tipo de código. Os livros começam com 978 ou 979.
          const isbn = codes.map((c) => c.rawValue).find((c) => /^97[89]\d{10}$/.test(c));
          if (!isbn) {
            timer = window.setTimeout(look, 200);
            return;
          }
          setOpen(false);
          read.current(isbn);
        };
        void look();
      } catch {
        if (stopped) return;
        setError("Não consegui abrir a câmera. Libere o acesso no navegador ou digite o ISBN.");
        setOpen(false);
      }
    };
    void start();
    return stop;
  }, [open]);

  if (!supported) return null;
  return (
    <div className="barcode">
      {open && (
        <>
          <video ref={video} playsInline muted aria-label="Câmera" />
          <p className="hint">Aponte para o código de barras da contracapa.</p>
        </>
      )}
      <button
        type="button"
        className="button quiet"
        onClick={() => {
          setError("");
          setOpen(!open);
        }}
      >
        {open ? "Fechar câmera" : "Ler código de barras"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
