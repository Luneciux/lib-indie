"use client";

import { useState } from "react";
import { finishReading, markRead } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Sheet } from "./sheet";

/** O que são as métricas, antes de perguntar se a leitura entra nelas. */
export function MetricsNote({ many = 1 }: { many?: number }) {
  return (
    <>
      <p>As métricas são os números da sua leitura: badges, nível e retrospectiva.</p>
      <p>{many === 1 ? "O livro aparece em Já li de qualquer jeito. Se você só quer deixar marcado que já leu, responda não, e as suas badges ficam como estão." : "Os livros aparecem em Já li de qualquer jeito. Se você só quer deixar marcado que já leu, responda não, e as suas badges ficam como estão."}</p>
    </>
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

function Steps({ bookId }: { bookId: string }) {
  const [before, setBefore] = useState(false);
  if (!before)
    return (
      <>
        <p>Quando você leu?</p>
        <button type="button" className="button main" onClick={() => setBefore(true)}>
          Já tinha lido antes
        </button>
        <p className="hint">Só marca o livro. O próximo passo pergunta se ele entra nas métricas.</p>
        <ActionForm action={finishReading} submit="Terminei agora" pendingLabel="Um instante…" tone="quiet" hidden={{ bookId }} />
        <p className="hint">Conta o dia de hoje, os pontos do livro e as badges.</p>
      </>
    );
  return (
    <>
      <h3>{metricsQuestion()}</h3>
      <MetricsNote />
      <ActionForm action={markRead} submit="Não, só marcar como lido" pendingLabel="Marcando…" hidden={{ bookId, counts: "nao" }} />
      <ActionForm action={markRead} submit="Sim, contar" pendingLabel="Marcando…" tone="quiet" hidden={{ bookId, counts: "sim" }} />
      <p className="hint">Dá para mudar depois, no menu do livro.</p>
      <button type="button" className="button quiet small" onClick={() => setBefore(false)}>
        Voltar
      </button>
    </>
  );
}
