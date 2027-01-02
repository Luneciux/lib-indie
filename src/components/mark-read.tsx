"use client";

import { useActionState, useState } from "react";
import { finishReading, markRead } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Sheet } from "./sheet";

/** O que são as métricas, antes de perguntar se a leitura entra nelas. */
export function MetricsNote({ many = 1 }: { many?: number }) {
  return (
    <p>
      Métricas são as suas badges, o nível e a retrospectiva. {many === 1 ? "O livro fica" : "Os livros ficam"} em Já li dos dois jeitos.
    </p>
  );
}

export const metricsQuestion = (many = 1) => (many === 1 ? "Quer que essa leitura entre nas métricas?" : "Quer que essas leituras entrem nas métricas?");

/** Já li, na página do livro: quando foi e, se faz tempo, se entra nas métricas. */
export function MarkRead({ bookId }: { bookId: string }) {
  return (
    <Sheet title="Já li" trigger="Já li" triggerClass="button quiet">
      <Steps bookId={bookId} />
    </Sheet>
  );
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M9 5l7 7-7 7" />
  </svg>
);

function Steps({ bookId }: { bookId: string }) {
  const [before, setBefore] = useState(false);
  const [finish, finishing, pending] = useActionState(finishReading, {});
  if (!before)
    return (
      <>
        <ul className="menu">
          <li>
            <button type="button" disabled={pending} onClick={() => setBefore(true)}>
              <span>
                Já tinha lido antes
                <small>Só marca o livro como lido</small>
              </span>
              <Arrow />
            </button>
          </li>
          <li>
            <form action={finishing}>
              <input type="hidden" name="bookId" value={bookId} />
              <button disabled={pending}>
                <span>
                  {pending ? "Um instante…" : "Terminei agora"}
                  <small>Conta o dia de hoje, os pontos e as badges</small>
                </span>
                <Arrow />
              </button>
            </form>
          </li>
        </ul>
        {finish.error && (
          <p className="error" role="alert">
            {finish.error}
          </p>
        )}
      </>
    );
  return (
    <>
      <h3>{metricsQuestion()}</h3>
      <MetricsNote />
      <div className="choices">
        <ActionForm action={markRead} submit="Não, só marcar" pendingLabel="Marcando…" hidden={{ bookId, counts: "nao" }} />
        <ActionForm action={markRead} submit="Sim, contar" pendingLabel="Marcando…" tone="quiet" hidden={{ bookId, counts: "sim" }} />
      </div>
      <p className="hint">Dá para mudar depois, no menu do livro.</p>
    </>
  );
}
