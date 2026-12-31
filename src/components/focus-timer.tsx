"use client";

import Link from "next/link";
import { useState, useTransition, type CSSProperties, type FormEvent } from "react";
import { saveCheckin, type CheckinResult } from "@/app/actions";
import { clockKey, elapsed, formatClock, limitOf, MODES, modeOf, nextBlock, pause, readSoFar, resume, startClock } from "@/lib/focus-clock";
import { newId } from "@/lib/new-id";
import { Celebration } from "./celebration";
import { Cover } from "./cover";
import { forgetClock, useClock } from "./use-clock";
import { BackArrow } from "./way-back";

type Book = { id: string; title: string; author: string; coverUrl: string | null; chapters: boolean };

const SPINES = ["--main", "--sky", "--yellow", "--leaf", "--lilac", "--coral", "--pink"];
const CIRCLE = 2 * Math.PI * 47;

export function FocusTimer({ me, books, first }: { me: string; books: Book[]; first: string }) {
  const key = clockKey(me);
  const [mode, setMode] = useState(MODES[0]!.id);
  const [bookId, setBookId] = useState(first);
  const [ending, setEnding] = useState(false);
  const [result, setResult] = useState<CheckinResult>({});
  const [pending, start] = useTransition();
  const { clock, now, change, allowSound } = useClock(key, !ending);

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!clock) return;
    const form = new FormData(e.currentTarget);
    start(async () => {
      try {
        const saved = await saveCheckin({
          id: clock.id,
          bookId: books.some((b) => b.id === clock.bookId) ? clock.bookId : "",
          minutes: Math.min(720, Math.max(1, Math.round(readSoFar(clock, Date.now()) / 60_000))),
          pages: Number(form.get("pages")),
          chapters: Number(form.get("chapters")),
          note: String(form.get("note") ?? ""),
          yesterday: false,
          blocks: clock.blocks,
        });
        setResult(saved);
        if (!saved.error) forgetClock(key);
      } catch {
        setResult({ error: "Não deu para salvar. O tempo está guardado neste aparelho: confira a internet e tente de novo." });
      }
    });
  };

  const book = books.find((b) => b.id === (clock?.bookId ?? bookId));

  if (result.badges)
    return (
      <main className="focus">
        <Celebration result={result} />
        <Link href="/leitura" className="button main">
          Ver a minha leitura
        </Link>
        <Link href="/" className="button quiet">
          Ir para o início
        </Link>
      </main>
    );

  if (!clock)
    return (
      <main className="focus">
        <header>
          <BackArrow href="/leitura" />
          <h1>Concentração</h1>
        </header>
        {books.length > 0 && (
          <div className="focus-books" role="group" aria-label="Livro">
            {books.map((b) => (
              <button key={b.id} type="button" aria-pressed={b.id === bookId} aria-label={b.title} onClick={() => setBookId(b.id === bookId ? "" : b.id)}>
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
              </button>
            ))}
          </div>
        )}
        <p className="focus-title">{book ? book.title : "Sem livro marcado"}</p>
        <div className="modes" role="group" aria-label="Tempo">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={m.id === mode} onClick={() => setMode(m.id)}>
              <b>{m.label}</b>
              <small>{m.hint}</small>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="button main"
          onClick={() => {
            allowSound();
            change(startClock(newId(), mode, bookId, Date.now()));
          }}
        >
          Começar a ler
        </button>
        <Link href={bookId ? `/leitura/ritmo?livro=${bookId}` : "/leitura/ritmo"} className="link">
          Medir o meu tempo por página
        </Link>
        <Link href="/pomodoro" className="link">
          Só quero o cronômetro
        </Link>
      </main>
    );

  const total = readSoFar(clock, now);
  if (ending)
    return (
      <main className="focus">
        <header>
          <h1>Como foi?</h1>
        </header>
        <p className="big-score">{total < 60_000 ? "Menos de 1 min" : `${Math.round(total / 60_000)} min`}</p>
        <p className="focus-title">{book?.title}</p>
        {total >= 60_000 && (
          <form className="form" onSubmit={save}>
            {book?.chapters && (
              <label>
                Capítulos lidos
                <input name="chapters" type="number" inputMode="numeric" min={0} max={200} />
              </label>
            )}
            <label>
              Páginas lidas (opcional)
              <input name="pages" type="number" inputMode="numeric" min={0} max={2000} />
            </label>
            <label>
              Como foi? (opcional)
              <input name="note" maxLength={200} autoComplete="off" />
            </label>
            {result.error && (
              <p className="error" role="alert">
                {result.error}
              </p>
            )}
            <button className="button main" disabled={pending}>
              {pending ? "Salvando…" : "Salvar check-in"}
            </button>
            <p className="hint">Sua família e seus amigos veem o check-in.</p>
          </form>
        )}
        <div className="pair">
          <button type="button" className="button quiet small" disabled={pending} onClick={() => setEnding(false)}>
            Voltar ao timer
          </button>
          <button
            type="button"
            className="button danger small"
            disabled={pending}
            onClick={() => {
              change(null);
              setEnding(false);
              setResult({});
            }}
          >
            Descartar
          </button>
        </div>
      </main>
    );

  const free = modeOf(clock).focus === null;
  const gone = elapsed(clock, now);
  // No modo livre não há fim: a capa se completa a cada 30 minutos.
  const share = clock.phase === "espera" ? 1 : free ? (gone % 1_800_000) / 1_800_000 : gone / limitOf(clock);
  const waiting = clock.phase === "espera";
  return (
    <main className={`focus running ${clock.phase}`}>
      <p className="focus-title" role="status">
        {waiting ? (free ? "Já são 3 horas" : "A pausa acabou") : clock.phase === "pausa" ? "Pausa. Estique as pernas" : clock.since === null ? "Parado" : (book?.title ?? "Lendo")}
      </p>
      <div className="dial" style={{ "--share": share } as CSSProperties}>
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="47" />
          <circle cx="50" cy="50" r="47" strokeDasharray={CIRCLE} strokeDashoffset={CIRCLE * (1 - share)} />
        </svg>
        {/* A capa ganha cor de baixo para cima enquanto a pessoa lê. */}
        <span className="reveal">
          <Cover title={book?.title ?? "Leitura"} author={book?.author ?? ""} url={book?.coverUrl ?? null} />
          <span aria-hidden>
            <Cover title={book?.title ?? "Leitura"} author={book?.author ?? ""} url={book?.coverUrl ?? null} />
          </span>
        </span>
      </div>
      <p className="focus-time" role="timer">
        {waiting ? formatClock(total) : formatClock(free ? gone : Math.max(0, limitOf(clock) - gone + 999))}
      </p>
      {!free && (
        <div className="spines" role="img" aria-label={`${clock.blocks} ${clock.blocks === 1 ? "bloco completo" : "blocos completos"}`}>
          {Array.from({ length: clock.blocks }, (_, i) => (
            <i key={i} style={{ "--tone": `var(${SPINES[i % SPINES.length]})`, "--h": `${2 + ((i * 7) % 5) * 0.2}rem` } as CSSProperties} />
          ))}
        </div>
      )}
      <div className="focus-actions">
        <button
          type="button"
          className="button quiet"
          onClick={() => {
            if (clock.phase === "foco" && clock.since !== null) change(pause(clock, Date.now()));
            setEnding(true);
          }}
        >
          Terminar
        </button>
        {!(waiting && free) && (
          <button
            type="button"
            className="button main"
            onClick={() => {
              allowSound();
              const at = Date.now();
              change(clock.phase !== "foco" ? nextBlock(clock, at) : clock.since === null ? resume(clock, at) : pause(clock, at));
            }}
          >
            {clock.phase === "pausa" ? "Pular a pausa" : waiting ? "Ler mais um bloco" : clock.since === null ? "Continuar" : "Parar um pouco"}
          </button>
        )}
      </div>
    </main>
  );
}
