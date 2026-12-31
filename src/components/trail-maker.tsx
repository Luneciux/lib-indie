"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { createPlan } from "@/app/actions";
import type { FoundBook } from "@/lib/book-search";
import { formatShortDay } from "@/lib/dates";
import { EVERY_DAY } from "@/lib/plan-days";
import { booksEnd, PACES } from "@/lib/roadmap";
import { Cover } from "./cover";
import { WishButton } from "./wish-button";

export type TrailStop = {
  title: string;
  author: string;
  coverUrl: string | null;
  bookId: string | null;
  pages: number;
  isbn: string;
  why: string;
  /** Já li, Tenho em casa, Com a família ou Ainda não tenho. */
  place: string;
  read: boolean;
  wanted: boolean;
};

/** As etapas de uma trilha de conhecimento. A pessoa tira o que não quer, escolhe o ritmo e cria o plano. */
export function TrailMaker({ name, stages, start, today }: { name: string; stages: { name: string; books: TrailStop[] }[]; start: string; today: string }) {
  const books = stages.flatMap((s) => s.books);
  const [chosen, setChosen] = useState(() => books.filter((b) => !b.read).map((b) => b.isbn));
  const [pace, setPace] = useState(1);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [pending, begin] = useTransition();
  const coverOf = (b: TrailStop) => b.coverUrl ?? covers[b.isbn] ?? null;

  // A capa do que não está na estante vem dos catálogos. Sem ela, fica a capa desenhada.
  const bare = books.filter((b) => !b.coverUrl).map((b) => b.isbn).join(" ");
  useEffect(() => {
    let here = true;
    const look = async () => {
      for (const isbn of bare.split(" ").filter(Boolean)) {
        if (!here) return;
        try {
          const { books: found = [] } = (await (await fetch(`/api/search?q=${isbn}`)).json()) as { books?: FoundBook[] };
          const url = found.find((b) => b.coverUrl)?.coverUrl;
          if (url && here) setCovers((now) => ({ ...now, [isbn]: url }));
        } catch {
          return;
        }
      }
    };
    void look();
    return () => {
      here = false;
    };
  }, [bare]);

  const picked = books.filter((b) => chosen.includes(b.isbn));
  const save = () =>
    begin(async () => {
      const settings = { name, startsOn: start, weekdays: EVERY_DAY, pace, bible: [], bibleEndsOn: null, bibleMixed: false, bibleAgain: false };
      const result = await createPlan(settings, picked.map((b) => ({ title: b.title, author: b.author, coverUrl: coverOf(b), bookId: b.bookId })), true);
      setError(result?.error ?? "");
    });

  return (
    <div className="maker">
      <ol className="know">
        {stages.map((s, i) => (
          <li key={s.name} className="card">
            <h2>
              <small>Etapa {i + 1}</small>
              {s.name}
            </h2>
            <ul className="rows">
              {s.books.map((b) => (
                <li key={b.isbn}>
                  <label className="row">
                    <Cover title={b.title} author={b.author} url={coverOf(b)} />
                    <span>
                      <b>{b.title}</b>
                      <small>{b.author}</small>
                      <small>{b.pages} páginas</small>
                    </span>
                    <input type="checkbox" checked={chosen.includes(b.isbn)} onChange={() => setChosen((now) => (now.includes(b.isbn) ? now.filter((x) => x !== b.isbn) : [...now, b.isbn]))} />
                  </label>
                  <p>{b.why}</p>
                  <div className="stage-foot">
                    {b.bookId ? <Link href={`/livro/${b.bookId}`}>{b.place}</Link> : <span>{b.place}</span>}
                    {!b.bookId && <WishButton book={{ title: b.title, author: b.author, coverUrl: coverOf(b) }} on={b.wanted} />}
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <section className="card form">
        <h2>Em que ritmo?</h2>
        <div className="chips wrap" role="group" aria-label="Ritmo">
          {PACES.slice(0, 3).map((p) => (
            <button key={p.value} type="button" aria-pressed={p.value === pace} onClick={() => setPace(p.value)}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="hint">Livro de estudo rende menos por dia, então o ritmo começa em um por mês. {start > today && `O plano começa em ${formatShortDay(start).replace(/\.$/, "")}. `}Datas, dias da semana e ordem mudam depois, no plano.</p>
      </section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="summary">
        <p aria-live="polite">
          {picked.length ? (
            <span>
              <b>
                {picked.length} {picked.length === 1 ? "livro" : "livros"}
              </b>{" "}
              até {formatShortDay(booksEnd(start, picked.length, pace))}
            </span>
          ) : (
            <span>Escolha pelo menos um livro.</span>
          )}
        </p>
        <div>
          <button type="button" className="button main" disabled={!picked.length || pending} onClick={save}>
            {pending ? "Salvando…" : "Criar plano"}
          </button>
        </div>
      </div>
    </div>
  );
}
