"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { answerQuiz } from "@/app/actions";
import { formatReturn } from "@/lib/dates";

/** Pede as perguntas para a IA, uma vez por livro. */
export function QuizMaker({ bookId }: { bookId: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const make = () =>
    start(async () => {
      setError("");
      try {
        const response = await fetch("/api/quiz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ livro: bookId }) });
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
      <p>A IA cria cinco perguntas sobre o livro. Elas valem para todo mundo que ler, e você responde uma vez só.</p>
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

/** Uma pergunta por vez. A correção vem no fim. */
export function QuizRunner({ bookId, questions }: { bookId: string; questions: { text: string; options: string[] }[] }) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const step = Math.min(answers.length, questions.length - 1);
  const full = answers.length === questions.length;
  const send = (all: number[]) =>
    start(async () => {
      try {
        setError((await answerQuiz(bookId, all)).error ?? "");
      } catch {
        setError("Não deu para salvar. Confira a internet e tente de novo.");
      }
    });
  const pick = (option: number) => {
    const all = [...answers.slice(0, step), option];
    setAnswers(all);
    if (all.length === questions.length) send(all);
  };
  const { text, options } = questions[step]!;
  return (
    <section className="reviewer">
      <progress max={questions.length} value={answers.length} aria-label="Perguntas respondidas" />
      <div className="ask" key={step}>
        <p>
          Pergunta {step + 1} de {questions.length}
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
        {full && !pending && error && (
          <button type="button" className="button main" onClick={() => send(answers)}>
            Tentar de novo
          </button>
        )}
      </div>
    </section>
  );
}
