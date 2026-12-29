"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveCheckin, type CheckinResult } from "@/app/actions";
import { newId } from "@/lib/new-id";
import { Celebration } from "./celebration";
import { useCloseSheet } from "./sheet";

export type OpenBook = { id: string; title: string; /** Tem meta com capítulos. */ chapters: boolean };

/** Marca que li hoje, ou ontem se esqueci. Só o dia é obrigatório. */
export function CheckinForm({ books }: { books: OpenBook[] }) {
  const close = useCloseSheet();
  const [id] = useState(newId);
  const [result, setResult] = useState<CheckinResult>({});
  const [bookId, setBookId] = useState(books[0]?.id ?? "");
  const [pending, start] = useTransition();
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    start(async () => {
      try {
        setResult(await saveCheckin({ id, bookId, minutes: Number(text("minutes")), pages: Number(text("pages")), chapters: Number(text("chapters")), note: text("note"), yesterday: text("day") === "ontem", blocks: 0 }));
      } catch {
        setResult({ error: "Não deu para salvar. Confira a internet e tente de novo." });
      }
    });
  };
  if (result.badges)
    return (
      <>
        <Celebration result={result} />
        <button type="button" className="button main" onClick={() => close?.()}>
          Fechar
        </button>
      </>
    );
  return (
    <form className="form" onSubmit={send}>
      <div className="answers">
        <label>
          Dia
          <select name="day">
            <option value="hoje">Hoje</option>
            <option value="ontem">Ontem</option>
          </select>
        </label>
        <label>
          Livro
          <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
            <option value="">Outro</option>
          </select>
        </label>
        {books.find((b) => b.id === bookId)?.chapters && (
          <label className="wide">
            Capítulos lidos
            <input name="chapters" type="number" inputMode="numeric" min={0} max={200} />
          </label>
        )}
      </div>
      <details>
        <summary>Anotar minutos, páginas ou como foi</summary>
        <div className="answers">
          <label>
            Minutos
            <input name="minutes" type="number" inputMode="numeric" min={0} max={720} />
          </label>
          <label>
            Páginas
            <input name="pages" type="number" inputMode="numeric" min={0} max={2000} />
          </label>
        </div>
        <label>
          Como foi?
          <input name="note" maxLength={200} autoComplete="off" />
        </label>
      </details>
      {result.error && (
        <p className="error" role="alert">
          {result.error}
        </p>
      )}
      <button className="button main" disabled={pending}>
        {pending ? "Salvando…" : "Marcar leitura"}
      </button>
      <p className="hint">Sua família e seus amigos veem que você leu.</p>
    </form>
  );
}
