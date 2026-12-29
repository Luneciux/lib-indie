"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveCheckin, type CheckinResult } from "@/app/actions";
import { newId } from "@/lib/new-id";
import { Celebration } from "./celebration";
import { Sheet, useCloseSheet } from "./sheet";

type Props = {
  bookId: string;
  number: number;
  name: string;
  state: "done" | "next" | "today" | "later";
  /** Quantos capítulos entram se a pessoa marcar até este. */
  count: number;
};

/** Um capítulo na trilha. Tocar em um mais à frente marca todos até ele. */
export function ChapterNode(props: Props) {
  const { number, name, state } = props;
  return (
    <Sheet
      title={name}
      triggerClass={`chapter ${state}`}
      triggerLabel={`${name}${state === "done" ? ", lido" : ""}`}
      trigger={
        <>
          <i>
            {state === "done" ? (
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            ) : (
              number
            )}
          </i>
          <span>{name}</span>
        </>
      }
    >
      <Mark {...props} />
    </Sheet>
  );
}

function Mark({ bookId, state, count }: Props) {
  const close = useCloseSheet();
  const [id] = useState(newId);
  const [result, setResult] = useState<CheckinResult>({});
  const [pending, start] = useTransition();
  // Depois de salvar, a trilha já mostra o capítulo como lido, e a comemoração continua aqui.
  if (result.badges)
    return (
      <>
        <Celebration result={result} />
        <button type="button" className="button main" onClick={() => close?.()}>
          Continuar
        </button>
      </>
    );
  if (state === "done") return <p>Você já leu este capítulo. Marcou sem querer? Apague o check-in em Leitura em grupo, nos últimos check-ins.</p>;
  const read = () =>
    start(async () => {
      try {
        setResult(await saveCheckin({ id, bookId, minutes: 0, pages: 0, chapters: count, blocks: 0, note: "", yesterday: false }));
      } catch {
        setResult({ error: "Não deu para salvar. Confira a internet e tente de novo." });
      }
    });
  return (
    <>
      {result.error && (
        <p className="error" role="alert">
          {result.error}
        </p>
      )}
      <button type="button" className="button main" disabled={pending} onClick={read}>
        {pending ? "Salvando…" : count === 1 ? "Já li este capítulo" : `Li até aqui, ${count} capítulos`}
      </button>
      <Link href={`/leitura/foco?livro=${bookId}`} className="button quiet">
        Ler com o timer
      </Link>
    </>
  );
}
