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
  quiz: "passed" | "again" | "unknown" | "mine" | "open";
};

const QUIZ = { passed: "Ver o quiz, você passou", again: "Tentar o quiz de novo", unknown: "Escrever o quiz deste capítulo", mine: "Ver o quiz que você escreveu", open: "Responder ao quiz do capítulo" };

/** Um capítulo na trilha. Tocar em um mais à frente marca todos até ele. */
export function ChapterNode(props: Props) {
  const { number, name, state, quiz } = props;
  return (
    <Sheet
      title={name}
      triggerClass={`chapter ${state}`}
      triggerLabel={`${name}${state === "done" ? `, lido${quiz === "passed" ? ", quiz passado" : ""}` : ""}`}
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
          <span>
            {name}
            {state === "done" && quiz === "passed" && <small>Quiz passado</small>}
            {state === "done" && quiz === "open" && <small>Falta o quiz</small>}
            {state === "done" && quiz === "again" && <small>Tente o quiz de novo</small>}
          </span>
        </>
      }
    >
      <Mark {...props} />
    </Sheet>
  );
}

function Mark({ bookId, number, state, count, quiz }: Props) {
  const close = useCloseSheet();
  const [id] = useState(newId);
  const [result, setResult] = useState<CheckinResult>({});
  const [pending, start] = useTransition();
  // Depois de salvar, a trilha já mostra o capítulo como lido, e a comemoração continua aqui.
  if (result.badges)
    return (
      <>
        <Celebration result={result} />
        <Link href={`/leitura/quiz/${bookId}?capitulo=${number}`} className="button main">
          Entendeu mesmo? Fazer o quiz
        </Link>
        <button type="button" className="button quiet" onClick={() => close?.()}>
          Deixar para depois
        </button>
      </>
    );
  if (state === "done")
    return (
      <>
        <Link href={`/leitura/quiz/${bookId}?capitulo=${number}`} className="button main">
          {QUIZ[quiz]}
        </Link>
        <p className="hint">Você já leu este capítulo. Marcou sem querer? Apague o check-in em Leitura em grupo, nos últimos check-ins.</p>
      </>
    );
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
