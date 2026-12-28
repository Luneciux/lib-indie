"use client";

import { useState, useTransition } from "react";
import { createInvite } from "@/app/actions";

export function InviteButton({ kind, familyId, label }: { kind: "amigo" | "familia"; familyId?: string; label: string }) {
  const [pending, start] = useTransition();
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");

  const create = () =>
    start(async () => {
      const result = await createInvite(kind, familyId);
      setMessage(result.error ?? "");
      setUrl(result.url ?? "");
    });

  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ title: "Minha estante", url });
      await navigator.clipboard.writeText(url);
      setMessage("Link copiado.");
    } catch (error) {
      // Fechar a janela de compartilhar não é erro.
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("Não deu para copiar. Selecione o link acima.");
    }
  };

  return (
    <div className="invite">
      {url ? (
        <>
          <input readOnly value={url} aria-label="Link do convite" onFocus={(e) => e.target.select()} />
          <button className="button main" onClick={share}>
            Enviar link
          </button>
          <p className="hint">Vale por 7 dias, para uma pessoa.</p>
        </>
      ) : (
        <button className="button quiet" onClick={create} disabled={pending}>
          {pending ? "Criando link…" : label}
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
