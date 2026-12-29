"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { answerQuiz } from "@/app/actions";
import type { Won } from "@/lib/badges";
import { formatReturn } from "@/lib/dates";
import { Medal } from "./medal";

/** Pede as perguntas para a IA, uma vez por livro. */
export function QuizMaker({ bookId, chapter }: { bookId: string; chapter: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const make = () =>
    start(async () => {
      setError("");
      try {
        const response = await fetch("/api/quiz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ livro: bookId, capitulo: chapter }) });
        const data = (await response.json()) as { error?: string; until?: string };
        if (data.until) return setError(`O limite grátis da IA acabou por agora. Volta ${formatReturn(new Date(data.until))}.`);
        if (data.error) return setError(data.error);
        router.refresh();
      } catch {
        setError("Não deu para criar o quiz. Confira a internet e tente de novo.");
      }
    });
  return (
    <section className="ask">
      <p>{chapter ? "A IA cria até cinco perguntas sobre este capítulo. Com 3 em 5 você passa, e dá para tentar de novo." : "A IA cria até cinco perguntas sobre o livro. Elas valem para todo mundo que ler, e você responde uma vez só."}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="button main" disabled={pending} onClick={make}>
        {pending ? "Criando as perguntas…" : "Criar o quiz"}
      </button>
    </section>
  );
}

type Questions = { text: string; options: string[] }[];

/** Uma pergunta por vez. A correção vem no fim, na mesma tela, junto com as badges ganhas. */
export function QuizRunner({ bookId, chapter, questions, again }: { bookId: string; chapter: number; /** null: já respondi. */ questions: Questions | null; /** Dá para tentar de novo. */ again?: Questions }) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [retry, setRetry] = useState(false);
  const [badges, setBadges] = useState<Won[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const asked = questions ?? (retry ? again : null);
  if (!asked)
    return (
      <>
        {badges.length > 0 && (
          <section className="celebration" role="status">
            <h2>{badges.length === 1 ? "Você ganhou uma badge" : `Você ganhou ${badges.length} badges`}</h2>
            <ul className="won">
              {badges.map((b) => (
                <li key={b.key}>
                  <Medal icon={b.icon} tone={b.tone} />
                  <b>{b.name}</b>
                </li>
              ))}
            </ul>
          </section>
        )}
        {again && (
          <section className="ask">
            <p>Ainda não deu. Dê uma olhada no capítulo e tente de novo: com 3 em 5 você passa.</p>
            <button
              type="button"
              className="button main"
              onClick={() => {
                setAnswers([]);
                setRetry(true);
              }}
            >
              Tentar de novo
            </button>
          </section>
        )}
      </>
    );
  const step = Math.min(answers.length, asked.length - 1);
  const send = (all: number[]) =>
    start(async () => {
      try {
        const result = await answerQuiz(bookId, all, chapter);
        setError(result.error ?? "");
        setBadges(result.badges ?? []);
        if (!result.error) {
          setRetry(false);
          window.scrollTo({ top: 0 });
        }
      } catch {
        setError("Não deu para salvar. Confira a internet e tente de novo.");
      }
    });
  const pick = (option: number) => {
    const all = [...answers.slice(0, step), option];
    setAnswers(all);
    if (all.length === asked.length) send(all);
  };
  const { text, options } = asked[step]!;
  return (
    <section className="reviewer">
      <progress max={asked.length} value={answers.length} aria-label="Perguntas respondidas" />
      <div className="ask" key={step}>
        <p>
          Pergunta {step + 1} de {asked.length}
        </p>
        <h2>{text}</h2>
        <div className="options">
          {options.map((o, i) => (
            <button key={i} type="button" aria-pressed={answers[step] === i} disabled={pending} onClick={() => pick(i)}>
              {o}
            </button>
          ))}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {error && !pending && (
          <button type="button" className="button main" onClick={() => send(answers)}>
            Enviar de novo
          </button>
        )}
      </div>
    </section>
  );
}
