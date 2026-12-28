"use client";

import { useState } from "react";

/** Abre a janela de compartilhar do aparelho ou copia. Devolve o que dizer na tela. */
export async function sendLink(data: { title: string; text?: string; url?: string }): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share(data);
      return "";
    }
    await navigator.clipboard.writeText([data.text, data.url].filter(Boolean).join(" "));
    return "Copiado.";
  } catch (error) {
    // Fechar a janela de compartilhar não é erro.
    return error instanceof DOMException && error.name === "AbortError" ? "" : "Não deu para copiar. Selecione o texto e copie.";
  }
}

/** Manda um texto pronto por mensagem, para quem não vê os avisos do app. */
export function SendText({ title, text, label }: { title: string; text: string; label: string }) {
  const [message, setMessage] = useState("");
  return (
    <div className="invite">
      <textarea readOnly rows={3} value={text} aria-label={title} onFocus={(e) => e.target.select()} />
      <button type="button" className="button quiet" onClick={async () => setMessage(await sendLink({ title, text }))}>
        {label}
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
