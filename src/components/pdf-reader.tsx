"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { deletePdf, getPdf, saveProgress } from "@/lib/pdf-store";
import { Dots, Sheet } from "./sheet";

const ZOOMS = [1, 1.5, 2];

/** Uma página. Só existe em imagem enquanto está perto da tela, para não encher a memória do celular. */
function Page({ doc, number, ratio, zoom, onSee }: { doc: PDFDocumentProxy; number: number; ratio: number; zoom: number; onSee: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [shape, setShape] = useState(ratio);

  useEffect(() => {
    const element = box.current!;
    const close = new IntersectionObserver(([entry]) => setNear(entry!.isIntersecting), { rootMargin: "100% 0px" });
    const middle = new IntersectionObserver(([entry]) => entry!.isIntersecting && onSee(number), { rootMargin: "-50% 0px" });
    close.observe(element);
    middle.observe(element);
    return () => {
      close.disconnect();
      middle.disconnect();
    };
  }, [number, onSee]);

  useEffect(() => {
    if (!near) return;
    const canvas = document.createElement("canvas");
    let cancel = () => {};
    let gone = false;
    const draw = async () => {
      const page = await doc.getPage(number);
      if (gone) return;
      const base = page.getViewport({ scale: 1 });
      setShape(base.height / base.width);
      const width = box.current!.clientWidth * Math.min(window.devicePixelRatio, 2);
      const viewport = page.getViewport({ scale: Math.min(width, 2400) / base.width });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const task = page.render({ canvas, viewport });
      cancel = () => task.cancel();
      await task.promise;
      if (!gone) box.current!.replaceChildren(canvas);
    };
    draw().catch((error: unknown) => {
      if (!gone) console.warn(`Página ${number}:`, error);
    });
    return () => {
      gone = true;
      cancel();
      canvas.remove();
      canvas.width = canvas.height = 0;
    };
  }, [doc, near, number, zoom]);

  return <div ref={box} id={`p${number}`} className="page" style={{ aspectRatio: String(1 / shape) }} role="img" aria-label={`Página ${number}`} />;
}

export function PdfReader({ bookId, title }: { bookId: string; title: string }) {
  const router = useRouter();
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.4);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "broken" | "locked">("loading");
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [inverted, setInverted] = useState(false);
  const first = useRef(1);

  useEffect(() => {
    let gone = false;
    let stop = () => {};
    const load = async () => {
      const stored = await getPdf(bookId);
      if (!stored) return setState("missing");
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      const task = pdfjs.getDocument({
        data: await stored.file.arrayBuffer(),
        cMapUrl: "/pdfjs/cmaps/",
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        wasmUrl: "/pdfjs/wasm/",
        iccUrl: "/pdfjs/iccs/",
      });
      stop = () => void task.destroy();
      if (gone) return stop();
      const loaded = await task.promise;
      const size = (await loaded.getPage(1)).getViewport({ scale: 1 });
      if (gone) return;
      first.current = Math.min(stored.page, loaded.numPages);
      setRatio(size.height / size.width);
      setPage(first.current);
      setDoc(loaded as unknown as PDFDocumentProxy);
      setState("ready");
    };
    load().catch((error: unknown) => {
      if (gone) return;
      console.warn("PDF:", error);
      setState(error instanceof Error && error.name === "PasswordException" ? "locked" : "broken");
    });
    return () => {
      gone = true;
      stop();
    };
  }, [bookId]);

  const goTo = (number: number) => document.getElementById(`p${number}`)?.scrollIntoView();

  // Volta para onde a pessoa parou.
  useEffect(() => {
    if (doc && first.current > 1) goTo(first.current);
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const timer = setTimeout(() => void saveProgress(bookId, page, doc.numPages).catch(() => {}), 500);
    return () => clearTimeout(timer);
  }, [bookId, doc, page]);

  const changeZoom = () => {
    setZoom(ZOOMS[(ZOOMS.indexOf(zoom) + 1) % ZOOMS.length]!);
    requestAnimationFrame(() => goTo(page));
  };

  const remove = async () => {
    await deletePdf(bookId);
    router.push(`/livro/${bookId}`);
  };

  const messages = {
    loading: "Abrindo o PDF…",
    missing: "O PDF deste livro não está neste aparelho. Adicione o arquivo na página do livro.",
    broken: "Não deu para abrir este PDF. O arquivo pode estar com defeito.",
    locked: "Este PDF tem senha. Tire a senha do arquivo e adicione de novo.",
  };

  return (
    <main className="reader">
      <header>
        <Link href={`/livro/${bookId}`} className="round" aria-label="Voltar para o livro">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <b>{title}</b>
        <Sheet
          title="Leitura"
          trigger={<Dots />}
          triggerLabel="Opções de leitura"
          items={[
            {
              label: "Apagar o PDF",
              hint: "O livro continua na estante",
              danger: true,
              panel: (
                <>
                  <p>O arquivo sai deste aparelho, com a página em que você parou.</p>
                  <button className="button danger" onClick={remove}>
                    Apagar o PDF
                  </button>
                </>
              ),
            },
          ]}
        >
          <label className="check">
            <input type="checkbox" checked={inverted} onChange={(e) => setInverted(e.target.checked)} />
            Páginas escuras
          </label>
        </Sheet>
      </header>
      {state !== "ready" || !doc ? (
        <p className="empty" role={state === "loading" ? "status" : "alert"}>
          {messages[state as keyof typeof messages]}
        </p>
      ) : (
        <>
          <div className={inverted ? "pages inverted" : "pages"}>
            <div style={{ width: `${zoom * 100}%` }}>
              {Array.from({ length: doc.numPages }, (_, i) => (
                <Page key={i} doc={doc} number={i + 1} ratio={ratio} zoom={zoom} onSee={setPage} />
              ))}
            </div>
          </div>
          <footer className="glass">
            <input
              type="range"
              min={1}
              max={doc.numPages}
              value={page}
              aria-label="Página"
              onChange={(e) => goTo(Number(e.target.value))}
            />
            <span>
              {page} de {doc.numPages}
            </span>
            <button onClick={changeZoom} aria-label={`Zoom, agora em ${zoom * 100}%`}>
              {zoom * 100}%
            </button>
          </footer>
        </>
      )}
    </main>
  );
}
