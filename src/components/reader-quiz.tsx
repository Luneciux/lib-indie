"use client";

import Link from "next/link";
import { useState, useTransition, type CSSProperties } from "react";
import { saveReader } from "@/app/actions";
import { GENRES, THEMES } from "@/lib/genres";
import { HABITS, PACES, readerType, SIZES, type Answer } from "@/lib/reader-type";
import type { Taste } from "@/lib/taste";

const STEPS = 3;

/** Perguntas curtas, de tocar. Dá para pular, e no fim aparece o tipo de leitor. */
export function ReaderQuiz({ initial, first, guessed }: { initial: Taste; first: boolean; /** Os gêneros vieram da estante. */ guessed: boolean }) {
  const [step, setStep] = useState(0);
  const [genres, setGenres] = useState(initial.genres);
  const [themes, setThemes] = useState(initial.themes);
  const [authors, setAuthors] = useState(initial.authors.join(", "));
  const [ways, setWays] = useState({ pace: initial.pace, size: initial.size, habit: initial.habit });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const go = (to: number) => {
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  const save = (skip: boolean) =>
    start(async () => {
      const result = await saveReader(skip ? { genres: [], themes: [], authors: "", pace: "", size: "", habit: "" } : { genres, themes, authors, ...ways });
      if (result.error) return setError(result.error);
      if (skip) window.location.assign("/");
      else go(STEPS);
    });

  const many = (label: string, options: readonly string[], chosen: string[], set: (next: string[]) => void) => (
    <div className="chips wrap" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={chosen.includes(o)} onClick={() => set(chosen.includes(o) ? chosen.filter((c) => c !== o) : [...chosen, o])}>
          {o}
        </button>
      ))}
    </div>
  );
  const one = (key: keyof typeof ways, label: string, options: Answer[]) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="chips wrap">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={ways[key] === o.value} onClick={() => setWays({ ...ways, [key]: ways[key] === o.value ? "" : o.value })}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );

  if (step === STEPS) {
    const type = readerType(genres, ways.pace);
    return (
      <div className="quiz">
        <div className="quiz-step" role="status">
          <div className="quiz-type" style={{ "--tone": `var(--${type.tone})` } as CSSProperties}>
            <small>Seu tipo de leitor</small>
            <b>{type.name}</b>
            <p>{type.text}</p>
          </div>
          <p className="hint">As sugestões do início já seguem o seu gosto. Para mudar, abra o menu e toque em Meu perfil de leitor.</p>
        </div>
        <Link href="/" className="button main">
          Ir para a estante
        </Link>
      </div>
    );
  }

  return (
    <div className="quiz">
      <progress value={step + 1} max={STEPS} aria-label={`Pergunta ${step + 1} de ${STEPS}`} />
      <div className="quiz-step" key={step}>
        {step === 0 && (
          <>
            <h2>O que você gosta de ler?</h2>
            <p className="hint">{guessed ? "Já marcamos os que mais aparecem nos seus livros. Mude como quiser." : "Marque quantos quiser."}</p>
            {many("Gêneros", GENRES.filter((g) => g !== "Outros"), genres, setGenres)}
          </>
        )}
        {step === 1 && (
          <>
            <h2>O que prende você em uma história?</h2>
            {many("Assuntos", THEMES, themes, setThemes)}
            <label>
              Autores que você ama <i>opcional</i>
              <input value={authors} onChange={(e) => setAuthors(e.target.value)} maxLength={400} autoComplete="off" placeholder="Clarice Lispector, Tolkien" />
              <small className="hint">Até cinco, separados por vírgula.</small>
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <h2>E como você lê?</h2>
            {one("pace", "Seu ritmo", PACES)}
            {one("size", "Tamanho do livro", SIZES)}
            {one("habit", "Seu jeito", HABITS)}
          </>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="button main" disabled={pending} onClick={() => (step < STEPS - 1 ? go(step + 1) : save(false))}>
        {pending ? "Salvando…" : step < STEPS - 1 ? "Continuar" : "Ver meu tipo de leitor"}
      </button>
      {step > 0 ? (
        <button type="button" className="link" disabled={pending} onClick={() => go(step - 1)}>
          Voltar
        </button>
      ) : first ? (
          <button type="button" className="link" disabled={pending} onClick={() => save(true)}>
            Pular por agora
          </button>
        ) : (
          <Link href="/" className="link">
            Voltar sem mudar
          </Link>
        )}
    </div>
  );
}
