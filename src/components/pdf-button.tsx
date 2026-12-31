"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent } from "react";
import { keepPdf } from "@/lib/offline";
import { getPdf, savePdf, type StoredPdf } from "@/lib/pdf-store";

/** O PDF deste livro guardado neste aparelho, se houver. */
function usePdf(bookId: string) {
  const [pdf, setPdf] = useState<StoredPdf | undefined>();
  useEffect(() => {
    getPdf(bookId).then(setPdf, () => setPdf(undefined));
  }, [bookId]);
  return pdf;
}

const Read = ({ bookId, pdf }: { bookId: string; pdf: StoredPdf }) => (
  <Link href={`/ler/${bookId}`} className="button quiet">
    {pdf.page > 1 ? `Continuar na página ${pdf.page}` : "Ler PDF"}
  </Link>
);

/** Só aparece quando já tem PDF guardado. */
export function PdfLink({ bookId }: { bookId: string }) {
  const pdf = usePdf(bookId);
  return pdf ? <Read bookId={bookId} pdf={pdf} /> : null;
}

/** Abre o PDF guardado neste aparelho ou deixa escolher um arquivo. */
export function PdfButton({ bookId }: { bookId: string }) {
  const router = useRouter();
  const pdf = usePdf(bookId);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    const start = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
    if (!start.includes("%PDF-")) return setError("Esse arquivo não é um PDF.");
    setSaving(true);
    try {
      await savePdf(bookId, file);
      void keepPdf(bookId).catch((error: unknown) => console.warn("Leitor não guardado:", error));
      router.push(`/ler/${bookId}`);
    } catch {
      setSaving(false);
      setError("Não deu para guardar o PDF. O celular pode estar sem espaço, ou o navegador em modo anônimo.");
    }
  };

  return (
    <>
      {pdf ? (
        <Read bookId={bookId} pdf={pdf} />
      ) : (
        <label className="button quiet file">
          {saving ? "Guardando…" : "Adicionar PDF"}
          <input type="file" accept="application/pdf,.pdf" onChange={add} disabled={saving} />
        </label>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
