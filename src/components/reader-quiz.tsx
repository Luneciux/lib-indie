"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveDuels, saveReader } from "@/app/actions";
import { GENRES, THEMES } from "@/lib/genres";
import { chooseDuels, pickOf, readPick, type Duel } from "@/lib/reader-traits";
import { buildReader, HABITS, PACES, SIZES, type Answer, type ReadSignal } from "@/lib/reader-type";
import { FIRST_COVERS, likeness as alike, LOVED } from "@/lib/loved-books";
import type { Taste } from "@/lib/taste";
import { Cover } from "./cover";
import { DuelGame } from "./duel-game";
import { ReaderPortrait } from "./reader-portrait";

const STEPS = 5;
const CHRISTIAN = "Cristianismo";
const STYLES = GENRES.filter((g) => g !== "Outros").flatMap((g) => (g === "Religião" ? [g, CHRISTIAN] : [g]));
/** Quantas capas entram a cada toque em mostrar mais. */
const BATCH = 12;
/** Quantas parecidas entram quando a pessoa toca em uma capa, e quantas das que ela já leu abrem a lista. */
const ALIKE = 3;

type Props = {
  initial: Taste;
  first: boolean;
  /** Os gêneros vieram da estante. */
  guessed: boolean;
  /** O que ela já leu, para o resultado. */
  read: ReadSignal;
  /** As capas que ela tem na estante e as parecidas, para abrir a lista. */
  near?: string[];
  /** A capa em que ela tocou no perfil: já chega escolhida. */
  touched?: string | null;
  /** Uma etapa só, para quem já respondeu o resto: as capas com os gêneros, ou os duelos. */
  only?: "livros" | "duelos" | null;
};

/** Perguntas curtas, de tocar. Dá para pular, e no fim aparece o retrato do leitor. */
export function ReaderQuiz({ initial, first, guessed, read, near = [], touched = null, only = null }: Props) {
  const onlyBooks = only === "livros";
  const [step, setStep] = useState(0);
  // Ao salvar, a página volta dizendo que já não é a primeira vez.
  const [newcomer] = useState(first);
  const [genres, setGenres] = useState(() => [...new Set([...initial.genres, ...LOVED.filter((b) => b.id === touched).map((b) => b.genre)])]);
  const [themes, setThemes] = useState(initial.themes);
  const [authors, setAuthors] = useState(initial.authors.join(", "));
  const [ways, setWays] = useState({ pace: initial.pace, size: initial.size, habit: initial.habit });
  const [loved, setLoved] = useState(() => [...new Set([...(initial.loved ?? []), ...(touched ? [touched] : [])])]);
  const [shown, setShown] = useState(() => [...new Set([...(touched ? [touched] : []), ...Object.keys(read.known).slice(0, ALIKE), ...near, ...FIRST_COVERS.slice(0, near.length ? 6 : undefined)])]);
  const [picks, setPicks] = useState(initial.picks ?? []);
  // Os duelos são escolhidos quando a etapa abre, pelo que ela já tocou, e não mudam no meio do jogo.
  const [duels, setDuels] = useState<Duel[]>(() => (only === "duelos" ? chooseDuels(LOVED, initial.loved ?? [], initial.picks ?? [], initial.genres) : []));
  const [duelAt, setDuelAt] = useState(0);
  const [christian, setChristian] = useState(initial.christian ?? false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const go = (to: number) => {
    if (to === 1 && step === 0) {
      setDuels(chooseDuels(LOVED, loved, initial.picks ?? [], genres));
      setDuelAt(0);
    }
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  /** Tocar em um livro já marca o gênero dele. Ao desmarcar, o gênero sai se veio só dele. */
  const love = (id: string) => {
    const book = LOVED.find((b) => b.id === id)!;
    const on = !loved.includes(id);
    const next = on ? [...loved, id] : loved.filter((l) => l !== id);
    setLoved(next);
    // Cada toque traz mais alguns do mesmo jeito, no fim da lista.
    if (on) setShown((all) => [...all, ...LOVED.filter((b) => !all.includes(b.id) && !next.includes(b.id) && alike(b, book) >= 1).sort((a, b) => alike(b, book) - alike(a, book)).slice(0, ALIKE).map((b) => b.id)]);
    if (on) setGenres((all) => (all.includes(book.genre) ? all : [...all, book.genre]));
    else if (!initial.genres.includes(book.genre) && !LOVED.some((b) => next.includes(b.id) && b.genre === book.genre)) setGenres((all) => all.filter((g) => g !== book.genre));
  };
  /** Mostrar outros abre o leque: vêm primeiro os gêneros que menos apareceram. */
  const more = () => {
    const seen = new Map<string, number>();
    for (const b of LOVED) if (shown.includes(b.id)) seen.set(b.genre, (seen.get(b.genre) ?? 0) + 1);
    const rest = LOVED.filter((b) => !shown.includes(b.id));
    const next: string[] = [];
    while (next.length < BATCH && next.length < rest.length) {
      const b = rest.filter((r) => !next.includes(r.id)).reduce((x, y) => ((seen.get(y.genre) ?? 0) < (seen.get(x.genre) ?? 0) ? y : x));
      next.push(b.id);
      seen.set(b.genre, (seen.get(b.genre) ?? 0) + 1);
    }
    setShown([...shown, ...next]);
  };
  /** Um palpite por duelo. Sem palpite: tanto faz. */
  const pick = (d: Duel, winner: string | null) => {
    const [a, b] = d.sides;
    const others = picks.filter((p) => { const { winner: w, loser: l } = readPick(p); return ![pickOf(a.id, b.id), pickOf(b.id, a.id)].includes(pickOf(w, l)); });
    const next = winner ? [...others, pickOf(winner, winner === a.id ? b.id : a.id)] : others;
    setPicks(next);
    if (duelAt < duels.length - 1) setDuelAt(duelAt + 1);
    else if (only === "duelos") finishDuels(next);
    else go(2);
  };
  const finishDuels = (all: string[]) =>
    start(async () => {
      const result = await saveDuels(all);
      if (result.error) return setError(result.error);
      go(STEPS);
    });
  const save = (skip: boolean) =>
    start(async () => {
      const result = await saveReader(skip ? { genres: [], themes: [], authors: "", pace: "", size: "", habit: "", loved: [], picks: [], christian: null } : { genres, themes, authors, ...ways, loved, picks, christian });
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
      <p className="hint">Leu, gostou, tocou. A cada toque aparecem outros parecidos no fim da lista.</p>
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
          Mostrar outros estilos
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

  const game = duels[duelAt] && <DuelGame key={duelAt} duel={duels[duelAt]} at={duelAt} many={duels.length} busy={pending} onPick={(winner) => pick(duels[duelAt]!, winner)} />;

  if (only === "duelos" && step !== STEPS)
    return (
      <div className="quiz">
        <div className="quiz-step">{game}</div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {duelAt > 0 ? (
          <button type="button" className="link" disabled={pending} onClick={() => setDuelAt(duelAt - 1)}>
            Voltar
          </button>
        ) : (
          <Link href="/perfil#leitor" className="link">
            Voltar sem mudar
          </Link>
        )}
      </div>
    );

  if (step === STEPS) {
    const reader = buildReader({ genres, loved, picks, pace: ways.pace }, read);
    return (
      <div className="quiz">
        <div className="quiz-step" role="status">
          <ReaderPortrait reader={reader} />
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
        {step === 1 && game}
        {step === 2 && (
          <>
            <h2>O que você gosta de ler?</h2>
            <p className="hint">{loved.length ? "Já marcamos os gêneros dos livros que você tocou. Mude como quiser." : guessed ? "Já marcamos os que mais aparecem nos seus livros. Mude como quiser." : "Marque quantos quiser."}</p>
            {styles}
          </>
        )}
        {step === 3 && (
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
        {step === 4 && (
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
      {step !== 1 && (
      <button type="button" className="button main" disabled={pending} onClick={() => (step < STEPS - 1 ? go(step + 1) : save(false))}>
        {pending ? "Salvando…" : step < STEPS - 1 ? "Continuar" : "Ver meu tipo de leitor"}
      </button>
      )}
      {step > 0 ? (
        <button type="button" className="link" disabled={pending} onClick={() => (step === 1 && duelAt > 0 ? setDuelAt(duelAt - 1) : go(step - 1))}>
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
