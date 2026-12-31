"use client";

import Link from "next/link";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { savePace, type PaceResult } from "@/app/actions";
import type { Pages } from "@/lib/book-pages";
import { formatClock } from "@/lib/focus-clock";
import { newId } from "@/lib/new-id";
import { bookSeconds, bookTime, daysText, forgotten, GOOD_SAMPLE, holdPage, MAX_LAPS, onPage, pageClockKey, pageTime, restartPage, resumePage, startPages, totalOf, turnPage, undoPage, type Daily, type PageClock } from "@/lib/page-clock";
import { Cover } from "./cover";
import { useAwake } from "./use-clock";
import { BackArrow } from "./way-back";

type Book = { id: string; title: string; author: string; coverUrl: string | null; goal: Daily | null };

const readKept = (key: string): PageClock | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? "null") as PageClock | null;
    return kept?.id && Array.isArray(kept.laps) ? kept : null;
  } catch {
    return null;
  }
};
const keep = (key: string, clock: PageClock | null) => {
  try {
    if (clock) localStorage.setItem(key, JSON.stringify(clock));
    else localStorage.removeItem(key);
  } catch {
    // Aba privada: funciona, só não volta depois de fechar.
  }
};

/** Um toque a cada página. No fim, quanto tempo a pessoa leva no livro inteiro. */
export function PageTimer({ me, books, first }: { me: string; books: Book[]; first: string }) {
  const key = pageClockKey(me);
  const [bookId, setBookId] = useState(first);
  const [clock, setClock] = useState<PageClock | null>(null);
  const [now, setNow] = useState(0);
  const [ending, setEnding] = useState(false);
  const [found, setFound] = useState<{ id: string; pages: Pages | null } | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [result, setResult] = useState<PaceResult>({});
  const [pending, start] = useTransition();
  const book = books.find((b) => b.id === (clock?.bookId ?? bookId));
  const id = book?.id;

  const change = (next: PageClock | null) => {
    setNow(Date.now());
    setClock(next);
    keep(key, next);
  };

  // O que ficou aberto neste aparelho continua de onde estava.
  useEffect(() => {
    setNow(Date.now());
    setClock(readKept(key));
  }, [key]);
  useEffect(() => {
    const beat = () => setNow(Date.now());
    const timer = setInterval(beat, 500);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
    };
  }, []);
  useAwake(clock !== null && clock.since !== null && !ending && !forgotten(clock, now));

  // Os catálogos demoram, então a busca corre enquanto a pessoa lê.
  const started = clock !== null;
  useEffect(() => {
    if (!started || !id) return;
    let gone = false;
    fetch(`/api/paginas?livro=${id}`)
      .then(async (r) => (r.ok ? ((await r.json()) as { pages: Pages | null }).pages : null))
      .catch(() => null)
      .then((pages) => gone || setFound({ id, pages }));
    return () => {
      gone = true;
    };
  }, [started, id]);

  const known = found && found.id === id ? found.pages : null;
  const total = Number(typed ?? known?.count ?? 0);
  const laps = clock?.laps ?? [];
  const pace = { seconds: Math.max(1, Math.round(totalOf(laps) / 1000)), pages: laps.length };

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!clock) return;
    const checkin = new FormData(e.currentTarget).has("checkin");
    start(async () => {
      try {
        // Só o que a pessoa digitou vale como dela. O número do catálogo pode melhorar depois.
        const saved = await savePace({ id: clock.id, bookId: id ?? "", ...pace, bookPages: typed === null ? 0 : Number(typed), checkin });
        setResult(saved);
        if (!saved.error) keep(key, null);
      } catch {
        setResult({ error: "Não deu para salvar. O tempo está guardado neste aparelho: confira a internet e tente de novo." });
      }
    });
  };

  if (!clock)
    return (
      <main className="focus page-timer">
        <header>
          <BackArrow href={book ? `/livro/${book.id}` : "/leitura"} />
          <h1>Tempo por página</h1>
        </header>
        <p>Abra o livro no começo de uma página. Toque ao terminar cada uma, e o app calcula quanto tempo você leva no livro inteiro.</p>
        {books.length > 0 && (
          <div className="focus-books" role="group" aria-label="Livro">
            {books.map((b) => (
              <button key={b.id} type="button" aria-pressed={b.id === bookId} aria-label={b.title} onClick={() => setBookId(b.id === bookId ? "" : b.id)}>
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
              </button>
            ))}
          </div>
        )}
        <p className="focus-title">{book ? book.title : "Sem livro marcado: medimos só o seu ritmo"}</p>
        <button type="button" className="button main" onClick={() => change(startPages(newId(), bookId, Date.now()))}>
          Começar a página
        </button>
        <p className="hint">Uma página já basta. Com {GOOD_SAMPLE} ou mais, a conta fica melhor.</p>
      </main>
    );

  if (ending) {
    const saved = result.saved === true;
    const estimate = book && Number.isInteger(total) && total > 0;
    return (
      <main className="focus page-timer">
        <header>
          <h1>Seu ritmo</h1>
        </header>
        <div className="pace-result" role="status">
          <p className="big-score">{pageTime(pace.seconds / pace.pages)}</p>
          <p className="focus-title">por página, em {pace.pages === 1 ? "1 página" : `${pace.pages} páginas`}</p>
          {estimate ? (
            <div>
              <small>{book.title}</small>
              <b>{bookTime(bookSeconds(pace, total))}</b>
              <small>{daysText(pace, total, book.goal)}</small>
            </div>
          ) : (
            !book && (
              <div>
                <small>Um livro de 300 páginas</small>
                <b>{bookTime(bookSeconds(pace, 300))}</b>
                <small>{daysText(pace, 300, null)}</small>
              </div>
            )
          )}
        </div>
        {saved ? (
          <>
            <p role="status">
              {result.streak ? `Salvo. ${result.streak === 1 ? "Primeiro dia da sequência" : `${result.streak} dias seguidos lendo`}` : "Salvo"}
              {result.badges?.length ? `, e você ganhou ${result.badges.map((b) => b.name).join(" e ")}` : ""}.
            </p>
            <Link href={book ? `/livro/${book.id}` : "/"} className="button main">
              {book ? "Ir para o livro" : "Ir para o início"}
            </Link>
          </>
        ) : (
          <>
            <form className="form" onSubmit={save}>
              {book && (
                <label>
                  Quantas páginas o livro tem
                  <input type="number" inputMode="numeric" min={1} max={9999} value={typed ?? known?.count ?? ""} onChange={(e) => setTyped(e.target.value)} />
                  <small>{known && typed === null ? (known.exact ? "Achamos este número. Corrija se o seu for outro." : "Número de outra edição. Confira na última página do seu.") : "Está na última página numerada."}</small>
                </label>
              )}
              <label className="check">
                <input type="checkbox" name="checkin" defaultChecked={Boolean(book)} />
                <span>
                  Contar como leitura de hoje
                  <small>Entra na sequência, e a família e os amigos veem que você leu. O seu tempo por página só você vê.</small>
                </span>
              </label>
              {result.error && (
                <p className="error" role="alert">
                  {result.error}
                </p>
              )}
              <button className="button main" disabled={pending}>
                {pending ? "Salvando…" : "Salvar"}
              </button>
            </form>
            <div className="pair">
              <button type="button" className="button quiet small" disabled={pending} onClick={() => (change(resumePage({ ...clock, kept: 0 }, Date.now())), setEnding(false))}>
                Ler mais uma
              </button>
              <button
                type="button"
                className="button danger small"
                disabled={pending}
                onClick={() => {
                  change(null);
                  setEnding(false);
                  setTyped(null);
                  setResult({});
                }}
              >
                Descartar
              </button>
            </div>
          </>
        )}
      </main>
    );
  }

  const lost = forgotten(clock, now);
  const held = clock.since === null;
  const full = laps.length >= MAX_LAPS;
  return (
    <main className={`focus page-timer running${held || lost ? " held" : ""}`}>
      <p className="focus-title" role="status">
        {lost ? "Ainda está nesta página? Já são 15 minutos" : held ? "Parado" : (book?.title ?? "Lendo")}
      </p>
      <button
        type="button"
        className="page-turn"
        disabled={full}
        onClick={() => {
          const at = Date.now();
          change(forgotten(clock, at) ? restartPage(clock, at) : held ? resumePage(clock, at) : turnPage(clock, at));
        }}
      >
        <small>{laps.length + 1}ª página</small>
        <span className="focus-time" key={laps.length}>
          {formatClock(onPage(clock, now))}
        </span>
        <b>{full ? "Já é o bastante" : lost ? "Recomeçar esta página" : held ? "Continuar" : "Terminei a página"}</b>
      </button>
      <p className="focus-title">
        {laps.length === 0 ? "Toque no cartão quando chegar ao fim da página" : `Média de ${pageTime(pace.seconds / pace.pages)} por página`}
      </p>
      {laps.length > 0 && (
        <button type="button" className="link" onClick={() => change(undoPage(clock, Date.now()))}>
          Toquei sem querer, desfazer
        </button>
      )}
      <div className="focus-actions">
        {!held && !lost && (
          <button type="button" className="button quiet" onClick={() => change(holdPage(clock, Date.now()))}>
            Pausar
          </button>
        )}
        {laps.length > 0 ? (
          <button
            type="button"
            className="button main"
            onClick={() => {
              change(holdPage(clock, Date.now()));
              setEnding(true);
            }}
          >
            Ver resultado
          </button>
        ) : (
          <button type="button" className="button quiet" onClick={() => change(null)}>
            Cancelar
          </button>
        )}
      </div>
      {laps.length > 0 && <p className="hint">A página pela metade não entra na conta.</p>}
    </main>
  );
}
