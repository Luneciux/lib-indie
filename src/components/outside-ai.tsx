"use client";

import { useEffect, useState } from "react";
import { formatReturn } from "@/lib/dates";

const ASSISTANTS = [
  { name: "Gemini", url: "https://gemini.google.com/app" },
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
];

export const Assistants = () => (
  <div className="chips wrap">
    {ASSISTANTS.map((a) => (
      <a key={a.name} href={a.url} target="_blank" rel="noreferrer">
        {a.name}
      </a>
    ))}
  </div>
);

export function CopyPrompt({ prompt }: { prompt: string }) {
  /** Guarda qual texto foi copiado: se o prompt mudar, o botão volta. */
  const [copied, setCopied] = useState("");
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(prompt);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <button type="button" className="button main" onClick={copy}>
        {copied === prompt ? "Prompt copiado" : "Copiar prompt"}
      </button>
      {failed && <p role="status">Não deu para copiar. Abra o texto abaixo e copie à mão.</p>}
      <details>
        <summary>Ver o prompt</summary>
        <pre>{prompt}</pre>
      </details>
    </>
  );
}

/** Até quando a IA do app está parada. Volta sozinha para null quando o prazo passa. */
export function useAiPause(initial: string | null) {
  const [until, setUntil] = useState(initial);
  useEffect(() => {
    if (!until) return;
    const timer = setTimeout(() => setUntil(null), Math.max(0, Date.parse(until) - Date.now()));
    return () => clearTimeout(timer);
  }, [until]);
  return [until, setUntil] as const;
}

export const AiPaused = ({ until, children }: { until: string; children: string }) => (
  <p className="paused" role="status">
    <b>A IA do app está indisponível agora</b>
    <span suppressHydrationWarning>
      O limite grátis acabou e volta {formatReturn(new Date(until))}. {children}
    </span>
  </p>
);
