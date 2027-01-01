"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { orderPlanBooks, sharePlan, shufflePlan, unsharePlan } from "@/app/actions";
import { sendLink } from "./share-link";

/** O link para outra pessoa copiar o plano. */
export function PlanSharer({ planId, name, url: saved }: { planId: string; name: string; url: string | null }) {
  const [url, setUrl] = useState(saved);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const create = () =>
    start(async () => {
      const result = await sharePlan(planId);
      setMessage(result.error ?? "");
      if (result.url) setUrl(result.url);
    });
  const stop = () =>
    start(async () => {
      const result = await unsharePlan(planId);
      setMessage(result.error ?? "O link parou de funcionar. Quem já copiou continua com o plano.");
      if (!result.error) setUrl(null);
    });
  return (
    <div className="invite">
      <p>Quem abrir o link vê o que o plano tem para ler e pode copiar para si, começando do zero. Aparece o seu primeiro nome e a sua foto, mas não quanto você já leu. Se o plano tem só parte da Bíblia, vai só essa parte: para mandar ela toda, use Mandar um plano da Bíblia, no fim da tela de planos.</p>
      {url ? (
        <>
          <input readOnly value={url} aria-label="Link do plano" onFocus={(e) => e.target.select()} />
          <button type="button" className="button main" onClick={async () => setMessage(await sendLink({ title: name, text: `Copie o meu plano de leitura: ${name}`, url }))}>
            Enviar link
          </button>
          <Link href={new URL(url).pathname} className="button quiet">
            Ver como fica
          </Link>
          <button type="button" className="button quiet" disabled={pending} onClick={stop}>
            Desligar o link
          </button>
        </>
      ) : (
        <button type="button" className="button main" disabled={pending} onClick={create}>
          {pending ? "Criando link…" : "Criar link"}
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}

/** Sorteia a ordem dos livros que ainda não começaram, e deixa voltar atrás. */
export function ShuffleButton({ planId, order }: { planId: string; order: string[] }) {
  const [before, setBefore] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const mix = () =>
    start(async () => {
      const result = await shufflePlan(planId);
      setError(result.error ?? "");
      if (!result.error) setBefore((old) => old ?? order);
    });
  const back = () =>
    start(async () => {
      const result = await orderPlanBooks(planId, before!);
      setError(result.error ?? "");
      if (!result.error) setBefore(null);
    });
  return (
    <>
      <button type="button" className="button quiet small" disabled={pending} onClick={mix}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M3 7h3.5c2 0 3.3 1 4.4 2.7l2.2 3.6c1.100 1.700 2.400 2.700 4.400 2.700H21M3 17h3.500c1.600 0 2.800-.7 3.800-1.900M13.700 8.900c1-1.200 2.200-1.900 3.800-1.900H21M18 4l3 3-3 3M18 13l3 3-3 3" />
        </svg>
        {pending ? "Embaralhando…" : "Embaralhar"}
      </button>
      {before && (
        <button type="button" className="button quiet small" disabled={pending} onClick={back}>
          Voltar à ordem de antes
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
