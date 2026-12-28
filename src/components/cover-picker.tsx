"use client";

import { useEffect, useState, useTransition } from "react";
import { setCover, setCoverPhoto } from "@/app/actions";
import { coverSrc } from "@/lib/covers";
import { shrinkPhoto } from "@/lib/photo";
import { BarcodeScanner } from "./barcode-scanner";
import { PhotoAdjust } from "./photo-adjust";
import { useCloseSheet } from "./sheet";

type Props = { bookId: string; title: string; author: string; current: string | null; /** Sem isso, fecha a folha onde está. */ onDone?: () => void };

/** A busca de imagens, já com o livro escrito. */
const imageSearch = (title: string, author: string) =>
  `https://www.google.com/search?${new URLSearchParams({ tbm: "isch", q: `${title} ${author} capa do livro`.replace(/\s+/g, " ") })}`;

const imageIn = (data: DataTransfer | null) => [...(data?.files ?? [])].find((f) => f.type.startsWith("image/"));

export function CoverPicker({ bookId, title, author, current, onDone }: Props) {
  const [covers, setCovers] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  /** O número da contracapa, já enviado. Vazio procura pelo título. */
  const [isbn, setIsbn] = useState("");
  /** O código foi lido do próprio livro: a primeira imagem que abrir já é a capa dele. */
  const [scanned, setScanned] = useState(false);
  /** As imagens são da edição do ISBN, e não só do mesmo título. */
  const [exact, setExact] = useState(false);
  /** A foto que está sendo ajustada, antes de guardar. */
  const [raw, setRaw] = useState<{ image: Blob; whole: boolean } | null>(null);
  const [saving, start] = useTransition();
  const closeSheet = useCloseSheet();
  const close = onDone ?? closeSheet;

  useEffect(() => {
    const request = new AbortController();
    setCovers(null);
    setError("");
    fetch(`/api/covers?${new URLSearchParams({ book: bookId, ...(isbn && { isbn }) })}`, { signal: request.signal })
      .then((response) => response.json())
      .then((data: { covers?: string[]; exact?: boolean; error?: string }) => {
        const found = data.covers ?? [];
        // A capa de agora fica na lista, para comparar com as outras.
        setCovers(current && found.length && !isbn && !found.includes(current) ? [current, ...found] : found);
        setExact(data.exact === true);
        setError(data.error ?? "");
      })
      .catch(() => {
        if (!request.signal.aborted) setError("Sem conexão. Tente de novo.");
      });
    return () => request.abort();
  }, [bookId, isbn, current]);

  const sendPhoto = (file: Blob | undefined) => {
    if (!file) return;
    start(async () => {
      try {
        const form = new FormData();
        form.set("bookId", bookId);
        form.set("photo", await shrinkPhoto(file, 900));
        const result = await setCoverPhoto(form);
        if (result.error) setError(result.error);
        else close?.();
      } catch {
        setError("Não deu para usar essa foto. Tente de novo.");
      }
    });
  };

  // No computador, Ctrl+V em qualquer lugar da tela também vale.
  const adjust = (image: Blob) => {
    setError("");
    setRaw({ image, whole: true });
  };
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const image = imageIn(event.clipboardData);
      if (!image) return;
      event.preventDefault();
      setError("");
      setRaw({ image, whole: true });
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, []);

  const pasteImage = async () => {
    setError("");
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) return adjust(await item.getType(type));
      }
      setError("Não tem imagem copiada. Abra a imagem no Google, segure nela ou clique com o botão direito, e toque em Copiar imagem.");
    } catch {
      setError("O navegador não deixou colar. Salve a imagem e escolha ela em “Tirar ou escolher uma foto da capa”.");
    }
  };

  const choose = (url: string | null) =>
    start(async () => {
      const result = await setCover(bookId, url);
      if (result.error) setError(result.error);
      else close?.();
    });

  const adjustCurrent = async () => {
    try {
      const src = coverSrc(current!);
      const response = await fetch(src.startsWith("/") ? src : `/api/cover-file?book=${bookId}`);
      if (!response.ok) throw new Error();
      setRaw({ image: await response.blob(), whole: true });
    } catch {
      setError("Não deu para abrir a capa de agora. Tente de novo.");
    }
  };

  if (raw)
    return (
      <>
        <PhotoAdjust file={raw.image} whole={raw.whole} saving={saving} onDone={sendPhoto} onCancel={() => setRaw(null)} />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </>
    );

  return (
    <>
      {current && (
        <button type="button" className="button quiet" disabled={saving} onClick={adjustCurrent}>
          Ajustar a capa de agora
        </button>
      )}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hint" role="status">
          {!covers
            ? "Procurando capas…"
            : covers.length
              ? isbn && !exact
                ? "Não achei a imagem desta edição. Veja se alguma destas é igual à sua."
                : covers.length > 1 && !isbn ? `Achei ${covers.length} capas. Toque na que você quer.` : "Toque na capa igual à sua."
              : (isbn ? "Nenhum catálogo tem a imagem desta edição. Procure no Google ou tire uma foto da capa." : "Não achei imagens deste livro. Procure no Google, tire uma foto da capa ou use o código de barras.")}
        </p>
      )}
      <ul className="covers" aria-busy={saving}>
        {covers?.map((url, i) => (
          <li key={url}>
            <button aria-label={`Usar a capa ${i + 1}`} aria-pressed={url === current} disabled={saving} onClick={() => choose(url)}>
              <img
                src={coverSrc(url)}
                alt=""
                loading="lazy"
                onLoad={() => {
                  if (!scanned || !exact || i > 0) return;
                  setScanned(false);
                  choose(url);
                }}
                onError={() => setCovers((all) => all?.filter((c) => c !== url) ?? null)}
              />
            </button>
          </li>
        ))}
      </ul>
      <label className="button main file" aria-busy={saving}>
        {saving ? "Guardando…" : "Tirar ou escolher uma foto da capa"}
        <input type="file" accept="image/*" disabled={saving} onChange={(e) => {
          setError("");
          const image = e.target.files?.[0];
          if (image) setRaw({ image, whole: false });
        }} />
      </label>
      <div className="paste">
        <a href={imageSearch(title, author)} target="_blank" rel="noreferrer" className="button quiet">
          Procurar no Google
        </a>
        <button type="button" className="button quiet" disabled={saving} onClick={pasteImage}>
          Colar imagem
        </button>
      </div>
      <p className="hint">No Google, abra a capa certa, copie a imagem e volte aqui para colar. Depois você ajusta os cantos.</p>
      <BarcodeScanner
        onRead={(code) => {
          setScanned(true);
          setIsbn(code);
        }}
      />
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          setScanned(false);
          setIsbn(String(new FormData(e.currentTarget).get("isbn")).trim());
        }}
      >
        <label>
          ISBN
          <input name="isbn" inputMode="numeric" maxLength={20} placeholder="978…" autoComplete="off" />
        </label>
        <p className="hint">É o número do código de barras, na contracapa. Acha a edição certa.</p>
        <button className="button quiet">Procurar pelo ISBN</button>
      </form>
      {current && (
        <button className="button quiet" disabled={saving} onClick={() => choose(null)}>
          Usar sem imagem
        </button>
      )}
    </>
  );
}
