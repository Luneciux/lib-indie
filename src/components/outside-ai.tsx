"use client";

import { useState } from "react";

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
