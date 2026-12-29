"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { createPlan, updatePlan } from "@/app/actions";
import { BIBLE, bibleToday, PARTS, type ChapterRead } from "@/lib/bible";
import { formatDay, formatShortDay } from "@/lib/dates";
import { defaultEnd, EVERY_DAY, isDay } from "@/lib/plan-days";
import { booksEnd, booksFit, PACES } from "@/lib/roadmap";
import type { PlanSettings } from "@/lib/roadmaps";
import { BookChooser, fill, type Candidate } from "./book-chooser";

const MODES = [
  { value: "livros", label: "Livros", hint: "Um ritmo por semana, com a conta de páginas" },
  { value: "biblia", label: "Bíblia", hint: "Só o que falta, ela toda ou os livros que você escolher" },
  { value: "juntos", label: "Livros e Bíblia", hint: "As duas leituras no mesmo dia" },
] as const;
export type PlanMode = (typeof MODES)[number]["value"];

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MAIN = BIBLE.filter((b) => b.part !== "deutero").map((b) => b.id);
const NAMES = { livros: "Meus livros", biblia: "Bíblia", juntos: "Livros e Bíblia" };

type Props = {
  mode: PlanMode;
  start: string;
  today: string;
  reads: ChapterRead[];
  books?: Candidate[];
  /** Para mudar um plano que já existe. Os livros dele mudam na tela do plano. */
  /** A leitura bíblica está ligada. */
  bible: boolean;
  editing?: { id: string; settings: PlanSettings; count: number };
};

/** Monta um plano: o que ler, em que ritmo e em quais dias. */
export function PlanMaker({ mode: first, start, today, reads, books = [], bible: withBible, editing }: Props) {
  const old = editing?.settings;
  const [mode, setMode] = useState<PlanMode>(first);
  const [name, setName] = useState(old?.name ?? "");
  const [startsOn, setStartsOn] = useState(old?.startsOn ?? start);
  const [weekdays, setWeekdays] = useState(old?.weekdays ?? EVERY_DAY);
  const [pace, setPace] = useState(old?.pace ?? 4);
  const [chosen, setChosen] = useState<string[]>([]);
  const [endsOn, setEndsOn] = useState(old?.bibleEndsOn ?? defaultEnd(start));
  const [mixed, setMixed] = useState(old?.bibleMixed ?? false);
  const readKeys = useMemo(() => {
    const set = new Set(reads.map((r) => `${r.book} ${r.chapter}`));
    return (id: string) => [...set].filter((k) => k.startsWith(`${id} `)).length;
  }, [reads]);
  const missing = useMemo(() => MAIN.filter((id) => readKeys(id) < BIBLE.find((b) => b.id === id)!.chapters), [readKeys]);
  const [scope, setScope] = useState<"falta" | "toda" | "escolher">(old?.bible.length ? "escolher" : missing.length ? "falta" : "toda");
  const [picked, setPicked] = useState<string[]>(old?.bible ?? []);
  const [again, setAgain] = useState(old?.bibleAgain ?? false);
  const [error, setError] = useState("");
  const [pending, begin] = useTransition();

  const hasBooks = mode !== "biblia";
  const hasBible = mode !== "livros";
  const bible = !hasBible ? [] : scope === "falta" ? missing : scope === "toda" ? MAIN : picked;
  const bibleAgain = scope === "toda" || (scope === "escolher" && again);
  const count = editing ? editing.count : chosen.length;
  const dates = isDay(startsOn) && (!hasBible || (isDay(endsOn) && endsOn >= startsOn));
  const fits = dates ? booksFit(startsOn, defaultEnd(startsOn), pace) : 0;
  const daily = dates && bible.length && weekdays.length ? bibleToday({ books: bible, mixed, again: bibleAgain, startsOn, endsOn, weekdays }, reads, today) : null;
  const ready = dates && weekdays.length > 0 && (!hasBooks || count > 0) && (!hasBible || Boolean(daily?.total));

  const save = () =>
    begin(async () => {
      const settings: PlanSettings = {
        name: name.trim() || NAMES[mode],
        startsOn,
        weekdays,
        pace: hasBooks ? pace : null,
        bible,
        bibleEndsOn: hasBible ? endsOn : null,
        bibleMixed: mixed,
        bibleAgain,
      };
      const list = hasBooks ? chosen.flatMap((key) => books.filter((b) => b.key === key)).map(({ title, author, coverUrl, bookId }) => ({ title, author, coverUrl, bookId })) : [];
      const result = editing ? await updatePlan(editing.id, settings) : await createPlan(settings, list);
      setError(result?.error ?? "");
    });
  const flip = (list: string[], ids: string[]) => (ids.every((id) => list.includes(id)) ? list.filter((id) => !ids.includes(id)) : [...new Set([...list, ...ids])]);

  return (
    <div className="maker">
      {!editing && withBible && (
        <div className="plan-modes" role="group" aria-label="O que você quer ler">
          {MODES.map((m) => (
            <button key={m.value} type="button" className="card" aria-pressed={m.value === mode} onClick={() => setMode(m.value)}>
              <b>{m.label}</b>
              <small>{m.hint}</small>
            </button>
          ))}
        </div>
      )}

      <section className="card form">
        <h2>Quando</h2>
        <label>
          Nome do plano
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={NAMES[mode]} autoComplete="off" />
        </label>
        <div className="dates">
          <label>
            Começa em
            <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </label>
          {hasBible && (
            <label>
              Bíblia até
              <input type="date" value={endsOn} min={startsOn} onChange={(e) => setEndsOn(e.target.value)} />
            </label>
          )}
        </div>
        <fieldset>
          <legend>Dias de leitura</legend>
          <div className="chips wrap days">
            {DAYS.map((label, d) => (
              <button key={label} type="button" aria-pressed={weekdays.includes(d)} onClick={() => setWeekdays(weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d].sort())}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      {hasBible && (
        <section className="card form">
          <h2>Bíblia</h2>
          <div className="chips wrap" role="group" aria-label="O que ler da Bíblia">
            {missing.length > 0 && !editing && (
              <button type="button" aria-pressed={scope === "falta"} onClick={() => setScope("falta")}>
                Só o que falta ler
              </button>
            )}
            {!editing && (
              <button type="button" aria-pressed={scope === "toda"} onClick={() => setScope("toda")}>
                Ela toda
              </button>
            )}
            {!editing && (
              <button type="button" aria-pressed={scope === "escolher"} onClick={() => { setPicked(picked.length ? picked : missing); setScope("escolher"); }}>
                Escolher os livros
              </button>
            )}
          </div>
          {scope === "falta" && (
            <p className="hint">
              {reads.length ? "O que você marcou como lido fica de fora. " : "Você ainda não marcou nada como lido, então entram os 66 livros. "}
              <Link href="/biblia">Marcar o que já li</Link>
            </p>
          )}
          {scope === "toda" && reads.length > 0 && <p className="hint">Conta do zero, mesmo o que você já leu.</p>}
          {scope === "escolher" && (
            <>
              {PARTS.map((p) => {
                const ids = BIBLE.filter((b) => b.part === p.id).map((b) => b.id);
                return (
                  <details key={p.id} open={p.id !== "deutero"} className="bible-pick">
                    <summary>{p.label}</summary>
                    <div className="chips wrap">
                      <button type="button" className="all" onClick={() => setPicked(flip(picked, ids))}>
                        {ids.every((id) => picked.includes(id)) ? "Tirar todos" : "Todos"}
                      </button>
                      {BIBLE.filter((b) => b.part === p.id).map((b) => (
                        <button key={b.id} type="button" aria-pressed={picked.includes(b.id)} onClick={() => setPicked(flip(picked, [b.id]))}>
                          {b.name}
                        </button>
                      ))}
                    </div>
                  </details>
                );
              })}
              {(again || picked.some((id) => readKeys(id) > 0)) && (
                <label className="check">
                  <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} />
                  Ler de novo os capítulos que já li
                </label>
              )}
            </>
          )}
          <fieldset>
            <legend>Ordem</legend>
            <div className="chips wrap">
              <button type="button" aria-pressed={!mixed} onClick={() => setMixed(false)}>
                Na ordem da Bíblia
              </button>
              <button type="button" aria-pressed={mixed} onClick={() => setMixed(true)}>
                Antigo e Novo juntos
              </button>
            </div>
          </fieldset>
        </section>
      )}

      {hasBooks && (
        <section className="card form">
          <h2>Livros</h2>
          <fieldset>
            <legend>Ritmo</legend>
            <div className="chips wrap">
              {PACES.map((p) => (
                <button key={p.value} type="button" aria-pressed={p.value === pace} onClick={() => setPace(p.value)}>
                  {p.label}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="hint">Livro grande ganha mais dias e livro pequeno, menos. A quantidade de páginas por dia fica parecida o plano todo.</p>
          {!editing && (
            <>
              {fits > 0 && (
                <p>
                  Neste ritmo cabem <b>{fits}</b> {fits === 1 ? "livro" : "livros"} até {formatDay(defaultEnd(startsOn))}.
                </p>
              )}
              <div className="pair start">
                <button type="button" className="button quiet small" disabled={chosen.length >= fits || !books.some((b) => !b.read && !chosen.includes(b.key))} onClick={() => setChosen(fill(books, chosen, fits))}>
                  {chosen.length ? "Completar por mim" : "Escolher por mim"}
                </button>
                {chosen.length > 0 && (
                  <button type="button" className="button quiet small" onClick={() => setChosen([])}>
                    Limpar
                  </button>
                )}
              </div>
              <BookChooser books={books} chosen={chosen} onChange={setChosen} />
            </>
          )}
        </section>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="summary sticky">
        <p aria-live="polite">
          {!dates && <span>Confira as datas.</span>}
          {daily && daily.total > 0 && (
            <span>
              <b>
                {daily.perDay} {daily.perDay === 1 ? "capítulo" : "capítulos"} por dia
              </b>
              , {daily.total.toLocaleString("pt-BR")} até {formatShortDay(daily.endsOn)}
            </span>
          )}
          {hasBooks && dates && (
            <span>
              <b>
                {count} {count === 1 ? "livro" : "livros"}
              </b>
              {count > 0 && `, até ${formatShortDay(booksEnd(startsOn, count, pace))}`}
            </span>
          )}
        </p>
        <button type="button" className="button main" disabled={!ready || pending} onClick={save}>
          {pending ? "Salvando…" : editing ? "Salvar" : "Criar plano"}
        </button>
      </div>
    </div>
  );
}
