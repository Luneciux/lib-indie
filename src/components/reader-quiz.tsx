"use client";

import Link from "next/link";
import { useState, useTransition, type CSSProperties } from "react";
import { saveReader } from "@/app/actions";
import { GENRES, THEMES } from "@/lib/genres";
import { HABITS, PACES, readerType, SIZES, type Answer } from "@/lib/reader-type";
import { LOVED } from "@/lib/loved-books";
import type { Taste } from "@/lib/taste";
import { Cover } from "./cover";

const STEPS = 4;
const CHRISTIAN = "Cristianismo";
const STYLES = GENRES.filter((g) => g !== "Outros").flatMap((g) => (g === "Religião" ? [g, CHRISTIAN] : [g]));
/** Quantas capas aparecem no começo, e quantas entram a cada toque em mostrar mais. */
const BATCH = 12;

/** Perguntas curtas, de tocar. Dá para pular, e no fim aparece o tipo de leitor. */
export function ReaderQuiz({ initial, first, guessed, onlyBooks = false }: { initial: Taste; first: boolean; /** Só as capas e os gêneros, para quem já respondeu o resto. */ onlyBooks?: boolean; /** Os gêneros vieram da estante. */ guessed: boolean }) {
  const [step, setStep] = useState(0);
  // Ao salvar, a página volta dizendo que já não é a primeira vez.
  const [newcomer] = useState(first);
  const [genres, setGenres] = useState(initial.genres);
  const [themes, setThemes] = useState(initial.themes);
  const [authors, setAuthors] = useState(initial.authors.join(", "));
  const [ways, setWays] = useState({ pace: initial.pace, size: initial.size, habit: initial.habit });
  const [loved, setLoved] = useState(initial.loved ?? []);
  const [shown, setShown] = useState(() => LOVED.slice(0, BATCH).map((b) => b.id));
  const [christian, setChristian] = useState(initial.christian ?? false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const go = (to: number) => {
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  /** Tocar em um livro já marca o gênero dele. Ao desmarcar, o gênero sai se veio só dele. */
  const love = (id: string) => {
    const book = LOVED.find((b) => b.id === id)!;
    const on = !loved.includes(id);
    const next = on ? [...loved, id] : loved.filter((l) => l !== id);
    setLoved(next);
    if (on) setGenres((all) => (all.includes(book.genre) ? all : [...all, book.genre]));
    else if (!initial.genres.includes(book.genre) && !LOVED.some((b) => next.includes(b.id) && b.genre === book.genre)) setGenres((all) => all.filter((g) => g !== book.genre));
  };
  /** As próximas capas são as mais parecidas com as que a pessoa já tocou. */
  const more = () => {
    const chosen = LOVED.filter((b) => loved.includes(b.id));
    const near = (b: (typeof LOVED)[number]) =>
      chosen.reduce((sum, c) => sum + (c.author === b.author ? 2 : 0) + (c.genre === b.genre ? 2 : 0) + c.themes.filter((t) => b.themes.includes(t)).length, 0);
    const rest = LOVED.filter((b) => !shown.includes(b.id)).sort((a, b) => near(b) - near(a));
    setShown([...shown, ...rest.slice(0, BATCH).map((b) => b.id)]);
  };
  const save = (skip: boolean) =>
    start(async () => {
      const result = await saveReader(skip ? { genres: [], themes: [], authors: "", pace: "", size: "", habit: "", loved: [], christian: null } : { genres, themes, authors, ...ways, loved, christian });
      if (result.error) return setError(result.error);
      if (skip || onlyBooks) window.location.assign("/");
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

  const covers = (
    <>
      <h2>Toque nos livros que você ama</h2>
      <p className="hint">Leu, gostou, tocou. É assim que a gente entende o seu estilo.</p>
      <ul className="loved">
        {/* Os que ela já tinha escolhido aparecem sempre. */}
        {LOVED.filter((b) => initial.loved?.includes(b.id) && !shown.includes(b.id))
          .concat(shown.map((id) => LOVED.find((b) => b.id === id)!))
          .map((b) => (
            <li key={b.id}>
              <button type="button" aria-pressed={loved.includes(b.id)} aria-label={`${b.title}, ${b.author}`} onClick={() => love(b.id)}>
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />
                </svg>
              </button>
            </li>
          ))}
      </ul>
      {shown.length < LOVED.length && (
        <button type="button" className="button quiet" onClick={more}>
          {loved.length ? "Mostrar mais parecidos" : "Mostrar outros"}
        </button>
      )}
    </>
  );

  /** Cristianismo é uma opção como as outras, mas fica guardado à parte: ele abre a leitura bíblica. */
  const styles = (
    <>
      {many("Gêneros", STYLES, christian ? [...genres, CHRISTIAN] : genres, (next) => {
        setChristian(next.includes(CHRISTIAN));
        setGenres(next.filter((g) => g !== CHRISTIAN));
      })}
      {christian && (
        <p className="hint" role="status">
          Com Cristianismo marcado, a leitura da Bíblia aparece no app. A sua família e os seus amigos veem os capítulos que você marcar como lidos no dia.
        </p>
      )}
    </>
  );

  if (onlyBooks)
    return (
      <div className="quiz">
        <div className="quiz-step">
          {covers}
          <h2>O que você gosta de ler?</h2>
          {styles}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="button main" disabled={pending} onClick={() => save(false)}>
          {pending ? "Salvando…" : "Salvar"}
        </button>
        <Link href="/" className="link">
          Voltar sem mudar
        </Link>
      </div>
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
          {newcomer && (
            <section className="card book-pace">
              <h2>Em quanto tempo você lê um livro?</h2>
              <p>Pegue um livro, cronometre uma página e descubra. Leva uns dois minutos.</p>
              <Link href="/leitura/ritmo" className="button quiet">
                Cronometrar uma página
              </Link>
            </section>
          )}
          <p className="hint">As sugestões do início já seguem o seu gosto. Para mudar, abra o seu perfil.</p>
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
        {step === 0 && covers}
        {step === 1 && (
          <>
            <h2>O que você gosta de ler?</h2>
            <p className="hint">{loved.length ? "Já marcamos os gêneros dos livros que você tocou. Mude como quiser." : guessed ? "Já marcamos os que mais aparecem nos seus livros. Mude como quiser." : "Marque quantos quiser."}</p>
            {styles}
          </>
        )}
        {step === 2 && (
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
        {step === 3 && (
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
