"use client";

import { useState } from "react";
import { startOpenPlan } from "@/app/actions";
import { ActionForm } from "./action-form";
import { sendLink } from "./share-link";

/** Em quanto tempo, e começar. */
export function StartOpenPlan({ code, terms }: { code: string; terms: { days: number; label: string; perDay: number }[] }) {
  const [days, setDays] = useState(365);
  return (
    <ActionForm action={startOpenPlan} submit="Começar hoje" pendingLabel="Criando o plano…" hidden={{ code, days: String(days) }}>
      <div className="ready" role="group" aria-label="Em quanto tempo">
        {terms.map((t) => (
          <button key={t.days} type="button" aria-pressed={t.days === days} onClick={() => setDays(t.days)}>
            <b>Em {t.label}</b>
            <small>Até {t.perDay} capítulos por dia</small>
          </button>
        ))}
      </div>
    </ActionForm>
  );
}

/** Manda o link de um plano da Bíblia toda, mesmo sem ter esse plano. */
export function SendOpenPlans({ plans }: { plans: { name: string; about: string; url: string }[] }) {
  const [message, setMessage] = useState("");
  return (
    <div className="invite">
      <p>A pessoa abre o link, cria a conta com e-mail e senha e toca em Começar hoje. O plano é dela, do zero.</p>
      <div className="ready">
        {plans.map((p) => (
          <button key={p.url} type="button" onClick={async () => setMessage(await sendLink({ title: p.name, text: `${p.name}: leia a Bíblia toda comigo. Abra o link, crie a sua conta e toque em Começar hoje.`, url: p.url }))}>
            <b>{p.name}</b>
            <small>{p.about}</small>
          </button>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
