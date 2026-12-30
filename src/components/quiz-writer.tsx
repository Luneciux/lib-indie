"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { writeQuiz } from "@/app/actions";
import type { Draft } from "@/lib/quiz-import";

export const draftKey = (bookId: string, chapter: number) => `quiz:${bookId}:${chapter}`;
const EMPTY: Draft = { pergunta: "", certa: "", erradas: ["", "", ""] };
const MOST = 5;
const FEWEST = 3;

const problemOf = ({ pergunta, certa, erradas }: Draft) => {
  const options = [certa, ...erradas].map((o) => o.trim().toLowerCase());
  if (!pergunta.trim() || options.some((o) => !o)) return "Preencha a pergunta e as quatro respostas.";
  return new Set(options).size < 4 ? "As quatro respostas precisam ser diferentes." : "";
};

type Props = { bookId: string; chapter: number; /** As perguntas de outra IA, para conferir. */ initial?: Draft[]; onDraft?: (kept: boolean) => void };

/** Quem já leu escreve ou confere as perguntas, uma por vez. O rascunho fica no aparelho até publicar. */
export function QuizWriter({ bookId, chapter, initial, onDraft }: Props) {
  const key = draftKey(bookId, chapter);
  const [list, setList] = useState<Draft[]>(initial ?? [EMPTY]);
  const [at, setAt] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  // Quem colou a resposta estava no fim do painel: a conferência começa do topo.
  useEffect(() => {
    if (initial) root.current?.closest("dialog")?.scrollTo(0, 0);
  }, [initial]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => {
    try {
      if (initial) return localStorage.setItem(key, JSON.stringify(initial));
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Draft[] | null;
      if (saved?.length) setList(saved);
    } catch {
      // Sem rascunho, começa vazio.
    }
  }, [key, initial]);
  const keep = (next: Draft[] | null) => {
    if (next) setList(next);
    onDraft?.(next !== null);
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {
      // Sem acesso ao armazenamento, só não guarda o rascunho.
    }
  };
  const now = list[at]!;
  const change = (part: Partial<Draft>) => keep(list.map((d, i) => (i === at ? { ...d, ...part } : d)));
  const go = (to: number) => {
    const problem = to > at ? problemOf(now) : "";
    setError(problem);
    if (problem) return;
    if (to === list.length) keep([...list, EMPTY]);
    setAt(to);
  };
  const drop = () => {
    setError("");
    keep(list.filter((_, i) => i !== at));
    setAt(Math.max(0, at - 1));
  };
  const publish = () => {
    const blank = (d: Draft) => ![d.pergunta, d.certa, ...d.erradas].some((t) => t.trim());
    const full = list.filter((d) => !blank(d));
    const bad = full.find(problemOf);
    if (bad) {
      setAt(list.indexOf(bad));
      return setError(problemOf(bad));
    }
    if (full.length < FEWEST) return setError(`Escreva pelo menos ${FEWEST} perguntas.`);
    start(async () => {
      try {
        const result = await writeQuiz(bookId, full, chapter);
        if (result.error) setError(result.error);
        else keep(null);
      } catch {
        setError("Não deu para salvar. Confira a internet e tente de novo.");
      }
    });
  };
  return (
    <div className="form" ref={root}>
      <p className="hint">
        {initial ? `Confira se a resposta certa está certa mesmo e mude o que quiser. São de ${FEWEST} a ${MOST} perguntas.` : `Escreva de ${FEWEST} a ${MOST}.`} Quem ler este livro no app responde, sem ver o seu nome.
      </p>
      <h3>
        Pergunta {at + 1} de {list.length}
      </h3>
      <label>
        Pergunta
        <textarea rows={2} maxLength={300} value={now.pergunta} onChange={(e) => change({ pergunta: e.target.value })} />
      </label>
      <label>
        Resposta certa
        <input maxLength={160} value={now.certa} onChange={(e) => change({ certa: e.target.value })} />
      </label>
      {now.erradas.map((wrong, i) => (
        <label key={i}>
          Resposta errada {i + 1}
          <input maxLength={160} value={wrong} onChange={(e) => change({ erradas: now.erradas.map((w, n) => (n === i ? e.target.value : w)) })} />
        </label>
      ))}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="answers">
        <button type="button" className="button quiet" disabled={at === 0} onClick={() => go(at - 1)}>
          Voltar
        </button>
        <button type="button" className="button quiet" disabled={at === MOST - 1} onClick={() => go(at + 1)}>
          {at === list.length - 1 ? "Mais uma" : "Próxima"}
        </button>
      </div>
      {list.length > 1 && (
        <button type="button" className="link" onClick={drop}>
          Tirar esta pergunta
        </button>
      )}
      <button type="button" className="button main" disabled={pending} onClick={publish}>
        {pending ? "Publicando…" : "Publicar o quiz"}
      </button>
    </div>
  );
}
