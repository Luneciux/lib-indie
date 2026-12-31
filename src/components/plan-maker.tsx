"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { createPlan, updatePlan } from "@/app/actions";
import { BIBLE, bibleToday, PARTS, type ChapterRead } from "@/lib/bible";
import { formatDay, formatShortDay } from "@/lib/dates";
import { daysText, defaultEnd, EVERY_DAY, isDay, nthDay, readingDays } from "@/lib/plan-days";
import { CHOICES, CLASSIC, readyPlan, type ReadyPlan, type RouteId } from "@/lib/ready-plans";
import { booksEnd, booksFit, PACES } from "@/lib/roadmap";
import type { PlanSettings } from "@/lib/roadmaps";
import { TRAILS } from "@/lib/knowledge-trails";
import { ReadyRoute } from "./ready-route";
import { BookChooser, fill, type Candidate } from "./book-chooser";
import { useKept } from "./way-back";

const MODES = [
  { value: "livros", label: "Ler meus livros", hint: "Você escolhe os livros e o ritmo. O app diz quantas páginas ler por dia" },
  { value: "biblia", label: "Bíblia", hint: "Alguns capítulos por dia: ela toda, só o que falta ou os livros que você escolher" },
  { value: "juntos", label: "Livros e Bíblia", hint: "As duas leituras no mesmo plano, um pouco de cada por dia" },
] as const;
export type PlanMode = (typeof MODES)[number]["value"];
const TONES = { livros: "var(--coral)", biblia: "var(--leaf)", juntos: "var(--sky)" };

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MAIN = BIBLE.filter((b) => b.part !== "deutero").map((b) => b.id);
const NAMES = { livros: "Meus livros", biblia: "Bíblia", juntos: "Livros e Bíblia" };

type Props = {
  mode: PlanMode;
  start: string;
  today: string;
  reads: ChapterRead[];
  books?: Candidate[];
  /** A leitura bíblica está ligada. */
  bible: boolean;
  /** A escolha de um livro só, que vira uma meta. */
  single?: ReactNode;
  /** Para mudar um plano que já existe. Os livros dele mudam na tela do plano. */
  editing?: { id: string; settings: PlanSettings; count: number; /** Páginas que faltam nos livros. */ due: number };
};

/** O que a pessoa já escolheu. Fica guardado para quando ela sai da tela e volta. */
type Draft = {
  mode: PlanMode;
  name: string;
  startsOn: string;
  weekdays: number[];
  pace: number;
  chosen: string[];
  endsOn: string;
  /** O prazo dos livros, ao mudar um plano. Em um novo, sai do ritmo. */
  booksUntil?: string;
  mixed: boolean;
  timeline: boolean;
  /** O plano escolhido na lista. Vazio: a pessoa monta o dela. */
  ready: RouteId | null;
  /** No plano pronto, deixa de fora o que já foi lido. */
  skip: boolean;
  scope: "falta" | "toda" | "escolher";
  picked: string[];
  again: boolean;
  /** Até que passo ela chegou. */
  reached: number;
};

/** Um plano com a Bíblia toda abre na opção dele, e não em Do meu jeito. */
function classic(old: PlanSettings | undefined): RouteId | null {
  if (!old || old.bibleMixed || old.bible.length !== MAIN.length || !MAIN.every((id) => old.bible.includes(id))) return null;
  return old.bibleTimeline ? "cronologica" : "inteira";
}

/** Monta um plano: o que ler, em que ritmo e em quais dias. Um novo vai por passos, e mudar um que existe é uma tela só. */
export function PlanMaker({ mode: first, start, today, reads, books = [], bible: withBible, single, editing }: Props) {
  const old = editing?.settings;
  const readKeys = useMemo(() => {
    const set = new Set(reads.map((r) => `${r.book} ${r.chapter}`));
    return (id: string) => [...set].filter((k) => k.startsWith(`${id} `)).length;
  }, [reads]);
  const missing = useMemo(() => MAIN.filter((id) => readKeys(id) < BIBLE.find((b) => b.id === id)!.chapters), [readKeys]);
  const [draft, setDraft] = useKept<Draft>("plano", {
    mode: first,
    name: old?.name ?? "",
    startsOn: old?.startsOn ?? start,
    weekdays: old?.weekdays ?? EVERY_DAY,
    pace: old?.pace ?? 4,
    chosen: [],
    endsOn: old?.bibleEndsOn ?? defaultEnd(start),
    booksUntil: old?.booksEndsOn ?? undefined,
    mixed: old?.bibleMixed ?? false,
    timeline: old?.bibleTimeline ?? false,
    ready: readyPlan(old?.bibleReady)?.id ?? classic(old),
    skip: old ? !old.bibleAgain : false,
    scope: old?.bible.length ? "escolher" : "falta",
    picked: old?.bible ?? [],
    again: old?.bibleAgain ?? false,
    reached: 0,
  });
  const set = (change: Partial<Draft>) => setDraft((now) => ({ ...now, ...change }));
  const { mode, name, startsOn, weekdays, pace, endsOn, picked, again } = draft;
  const ready = CHOICES.find((p) => p.id === draft.ready);
  // A cronológica e a Bíblia toda são um plano comum, com os livros todos.
  const plain = !ready || CLASSIC.some((p) => p.id === ready.id);
  const timeline = ready ? ready.id === "cronologica" : (draft.timeline ?? false);
  const mixed = !ready && draft.mixed;
  const skip = draft.skip ?? false;
  const chosen = draft.chosen.filter((key) => books.some((b) => b.key === key));
  const scope = draft.scope === "falta" && !missing.length ? "toda" : draft.scope;
  const [error, setError] = useState("");
  const [pending, begin] = useTransition();

  const hasBooks = mode !== "biblia";
  const hasBible = mode !== "livros";
  const steps = ["modo", ...(hasBible ? ["biblia"] : []), ...(hasBible && ready ? ["roteiro"] : []), ...(hasBooks ? ["livros"] : []), "quando"];
  // O passo fica no endereço, para o voltar do celular ir ao passo anterior em vez de sair.
  const asked = Number(useSearchParams().get("passo")) || 0;
  // Enquanto salva, a tela fica parada no último passo.
  const [frozen, setFrozen] = useState<number | null>(null);
  const at = frozen ?? Math.min(asked, draft.reached, steps.length - 1);
  const step = steps[at]!;
  const shows = (name: string) => (editing ? name !== "modo" && name !== "roteiro" : name === step);
  const visit = (to: number) => {
    const url = new URL(location.href);
    url.searchParams.set("passo", String(to));
    history.pushState(null, "", url);
  };
  const go = (to: number) => {
    set({ reached: Math.max(draft.reached, to) });
    visit(to);
  };
  const top = useRef<HTMLDivElement>(null);
  const shown = useRef(at);
  useEffect(() => {
    if (shown.current === at) return;
    if (at > shown.current) scrollTo({ top: 0, behavior: "instant" });
    shown.current = at;
    top.current?.focus({ preventScroll: true });
  }, [at]);

  const bible = !hasBible ? [] : ready ? MAIN : scope === "falta" ? missing : scope === "toda" ? MAIN : picked;
  const bibleAgain = ready ? Boolean(ready.loops) || !skip : scope === "toda" || (scope === "escolher" && again);
  const readCount = books.filter((b) => b.read).length;
  const count = editing ? editing.count : chosen.length;
  // Livros e Bíblia sem nenhum livro escolhido é um plano só da Bíblia.
  const usesBooks = hasBooks && (Boolean(editing) || count > 0);
  const booksUntil = editing ? (draft.booksUntil ?? old?.booksEndsOn ?? booksEnd(startsOn, count, pace)) : isDay(startsOn) ? booksEnd(startsOn, count, pace) : "";
  const booksDays = editing && usesBooks && isDay(startsOn) && isDay(booksUntil) ? readingDays(startsOn > today ? startsOn : today, booksUntil, weekdays) : 0;
  const dates = isDay(startsOn) && (!editing || !usesBooks || (isDay(booksUntil) && booksUntil >= startsOn)) && (!hasBible || (isDay(endsOn) && endsOn >= startsOn));
  const fits = dates ? booksFit(startsOn, defaultEnd(startsOn), pace) : 0;
  const daily = plain && dates && bible.length && weekdays.length ? bibleToday({ books: bible, mixed, timeline, again: bibleAgain, startsOn, endsOn, weekdays }, reads, today) : null;
  const kind: PlanMode = !usesBooks ? "biblia" : hasBible ? "juntos" : "livros";

  const usual = kind === "biblia" && ready ? ready.name : NAMES[kind];
  const perDay = ready?.days && dates && weekdays.length ? Math.ceil(ready.days / (readingDays(startsOn, endsOn, weekdays) || 1)) : 1;
  const pacing = ready && !plain && (ready.pace ?? `${skip ? "Até " : ""}${perDay} ${perDay === 1 ? "capítulo" : "capítulos"} por dia`);

  /** O que ainda impede de seguir. */
  const lacks =
    shows("biblia") && hasBible && !bible.length
      ? "Escolha pelo menos um livro da Bíblia."
      : daily?.total === 0
        ? "Você já leu tudo isso. Escolha outros livros ou marque para ler de novo."
        : shows("livros") && !editing && mode === "livros" && !count
          ? "Escolha pelo menos um livro."
          : shows("quando") && !dates
            ? isDay(startsOn) && (!hasBible || isDay(endsOn)) && (!editing || !usesBooks || isDay(booksUntil))
              ? "O fim precisa vir depois do começo."
              : "Confira as datas."
            : shows("quando") && !weekdays.length
              ? "Escolha pelo menos um dia da semana."
              : "";
  const last = Boolean(editing) || at === steps.length - 1;

  const save = () =>
    begin(async () => {
      const settings: PlanSettings = {
        name: name.trim() || usual,
        startsOn,
        weekdays,
        pace: usesBooks ? pace : null,
        booksEndsOn: editing && usesBooks ? booksUntil : null,
        bible,
        bibleEndsOn: hasBible ? endsOn : null,
        bibleMixed: mixed,
        bibleTimeline: timeline,
        bibleReady: hasBible && ready && !plain ? ready.id : null,
        bibleAgain,
      };
      const list = usesBooks ? chosen.flatMap((key) => books.filter((b) => b.key === key)).map(({ title, author, coverUrl, bookId }) => ({ title, author, coverUrl, bookId })) : [];
      if (!editing && at > 0) {
        // Os passos saem do histórico: do plano pronto, voltar não passa por eles de novo.
        setFrozen(at);
        await new Promise<void>((done) => {
          addEventListener("popstate", () => done(), { once: true });
          setTimeout(done, 1000);
          history.go(-at);
        });
      }
      const result = editing ? await updatePlan(editing.id, settings) : await createPlan(settings, list);
      setError(result?.error ?? "");
      if (result?.error && !editing) {
        for (let i = 1; i <= at; i++) visit(i);
        setFrozen(null);
      }
    });
  /** Um plano pronto já vem com o prazo e os dias dele. */
  const choose = (p: ReadyPlan<RouteId> | null) => {
    if ((p?.id ?? null) === (ready?.id ?? null)) return;
    const days = p?.weekdays ?? EVERY_DAY;
    const from = isDay(startsOn) ? startsOn : start;
    set({ ready: p?.id ?? null, weekdays: days, endsOn: p?.days ? nthDay(from, p.days, days) : defaultEnd(from) });
  };
  const flip = (list: string[], ids: string[]) => (ids.every((id) => list.includes(id)) ? list.filter((id) => !ids.includes(id)) : [...new Set([...list, ...ids])]);

  return (
    <div className="maker" ref={top} tabIndex={-1}>
      {!editing && at > 0 && (
        <div className="steps">
          <small>
            Passo {at + 1} de {steps.length}
          </small>
          <progress className="thick" value={at + 1} max={steps.length} aria-hidden />
        </div>
      )}
      {!editing && step === "modo" && (
        <div className="plan-modes" role="group" aria-label="O que você quer ler">
          <h2>O que você quer ler?</h2>
          {TRAILS.map((t) => (
            <Link key={t.id} href={`/planos/trilha/${t.id}`} className="card" style={{ "--tone": "var(--yellow)" } as CSSProperties}>
              <b>Aprender um assunto</b>
              <small>Uma trilha de livros em etapas. A primeira: {t.name.toLowerCase()}</small>
            </Link>
          ))}
          {single}
          {MODES.filter((m) => withBible || m.value === "livros").map((m) => (
            <button key={m.value} type="button" className="card" style={{ "--tone": TONES[m.value] } as CSSProperties} onClick={() => { set({ mode: m.value }); go(1); }}>
              <b>{m.label}</b>
              <small>{m.hint}</small>
            </button>
          ))}
        </div>
      )}

      {hasBible && shows("biblia") && (
        <section className="card form">
          <h2>{editing ? "Bíblia" : "O que ler da Bíblia?"}</h2>
          <div className="ready" role="group" aria-label="Plano da Bíblia">
            {CHOICES.map((p) => (
              <button key={p.id} type="button" aria-pressed={ready?.id === p.id} onClick={() => { choose(p); if (!editing) go(at + 1); }}>
                <b>{p.name}</b>
                <small>{p.about}</small>
              </button>
            ))}
            <button type="button" aria-pressed={!ready} onClick={() => choose(null)}>
              <b>Do meu jeito</b>
              <small>Você escolhe os livros e a ordem</small>
            </button>
          </div>
          {editing && ready && !ready.loops && reads.length > 0 && (
            <label className="check">
              <input type="checkbox" checked={skip} onChange={(e) => set({ skip: e.target.checked })} />
              Pular os capítulos que já li
            </label>
          )}
          {!ready && (
            <>
              <div className="chips wrap" role="group" aria-label="O que ler da Bíblia">
                {missing.length > 0 && !editing && (
                  <button type="button" aria-pressed={scope === "falta"} onClick={() => set({ scope: "falta" })}>
                    Só o que falta ler
                  </button>
                )}
                {!editing && (
                  <button type="button" aria-pressed={scope === "toda"} onClick={() => set({ scope: "toda" })}>
                    Ela toda
                  </button>
                )}
                {!editing && (
                  <button type="button" aria-pressed={scope === "escolher"} onClick={() => { set({ scope: "escolher", picked: picked.length ? picked : missing }); }}>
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
                          <button type="button" className="all" onClick={() => set({ picked: flip(picked, ids) })}>
                            {ids.every((id) => picked.includes(id)) ? "Tirar todos" : "Todos"}
                          </button>
                          {BIBLE.filter((b) => b.part === p.id).map((b) => (
                            <button key={b.id} type="button" aria-pressed={picked.includes(b.id)} onClick={() => set({ picked: flip(picked, [b.id]) })}>
                              {b.name}
                            </button>
                          ))}
                        </div>
                      </details>
                    );
                  })}
                  {(again || picked.some((id) => readKeys(id) > 0)) && (
                    <label className="check">
                      <input type="checkbox" checked={again} onChange={(e) => set({ again: e.target.checked })} />
                      Ler de novo os capítulos que já li
                    </label>
                  )}
                </>
              )}
              <fieldset>
                <legend>Ordem</legend>
                <div className="chips wrap">
                  <button type="button" aria-pressed={!mixed && !timeline} onClick={() => set({ mixed: false, timeline: false })}>
                    Na ordem da Bíblia
                  </button>
                  <button type="button" aria-pressed={timeline} onClick={() => set({ mixed: false, timeline: true })}>
                    Na ordem dos acontecimentos
                  </button>
                  <button type="button" aria-pressed={mixed} onClick={() => set({ mixed: true, timeline: false })}>
                    Antigo e Novo juntos
                  </button>
                </div>
                <p className="hint">{timeline ? "Do que aconteceu primeiro até o final, passando de um livro para outro. Um salmo de Davi, por exemplo, vem junto com a história dele. Algumas datas são discutidas, e aí a posição é aproximada." : mixed ? "Alterna os dois Testamentos, e eles terminam juntos." : "Um livro depois do outro, do começo ao fim."}</p>
              </fieldset>
            </>
          )}
        </section>
      )}

      {ready && shows("roteiro") && (
        <section className="card form">
          <h2>{ready.name}</h2>
          <p>{ready.about}</p>
          {!ready.loops && reads.length > 0 && (
            <label className="check">
              <input type="checkbox" checked={skip} onChange={(e) => set({ skip: e.target.checked })} />
              Pular os capítulos que já li
            </label>
          )}
          <ReadyRoute id={ready.id} startsOn={startsOn} endsOn={endsOn} weekdays={weekdays} again={bibleAgain} />
        </section>
      )}

      {hasBooks && !editing && shows("livros") && (
        <section className="card form">
          <h2>Quais livros e em que ritmo?</h2>
          <fieldset>
            <legend>Ritmo</legend>
            <div className="chips wrap">
              {PACES.map((p) => (
                <button key={p.value} type="button" aria-pressed={p.value === pace} onClick={() => set({ pace: p.value })}>
                  {p.label}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="hint">Livro grande ganha mais dias e livro pequeno, menos. A quantidade de páginas por dia fica parecida o plano todo.</p>
          {fits > 0 && (
            <p>
              Neste ritmo cabem <b>{fits}</b> {fits === 1 ? "livro" : "livros"} até {formatDay(defaultEnd(startsOn))}.
            </p>
          )}
          <div className="pair start">
            <button type="button" className="button quiet small" disabled={chosen.length >= fits || !books.some((b) => !b.read && !chosen.includes(b.key))} onClick={() => set({ chosen: fill(books, chosen, fits) })}>
              {chosen.length ? "Completar por mim" : `Escolher ${Math.min(fits, books.filter((b) => !b.read).length)} por mim`}
            </button>
            {chosen.length > 0 && (
              <button type="button" className="button quiet small" onClick={() => set({ chosen: [] })}>
                Limpar
              </button>
            )}
          </div>
          <p className="hint">A escolha olha {readCount > 0 ? `${readCount === 1 ? "o livro que você já leu" : `os ${readCount} livros que você já leu`}, as suas notas` : "as notas da família"} e o seu perfil de leitor. O que está em Quero ler vem primeiro.</p>
          <BookChooser books={books} chosen={chosen} onChange={(keys) => set({ chosen: keys })} />
        </section>
      )}

      {shows("quando") && (
        <section className="card form">
          <h2>{editing ? "Quando" : "Quando você vai ler?"}</h2>
          <label>
            Nome do plano
            <input value={name} onChange={(e) => set({ name: e.target.value })} maxLength={80} placeholder={usual} autoComplete="off" />
          </label>
          <div className="dates">
            <label>
              Começa em
              <input type="date" value={startsOn} onChange={(e) => set({ startsOn: e.target.value })} />
            </label>
            {hasBible && (
              <label>
                Bíblia até
                <input type="date" value={endsOn} min={startsOn} onChange={(e) => set({ endsOn: e.target.value })} />
              </label>
            )}
            {editing && usesBooks && (
              <label>
                Livros até
                <input type="date" value={booksUntil} min={startsOn} onChange={(e) => set({ booksUntil: e.target.value })} />
              </label>
            )}
          </div>
          {hasBible && !usesBooks && ready?.fixed ? (
            <p className="hint">Neste plano, cada dia da semana já tem a sua leitura.</p>
          ) : (
            <fieldset>
              <legend>Dias de leitura</legend>
              <div className="days">
                {DAYS.map((label, d) => (
                  <button key={label} type="button" aria-label={label} aria-pressed={weekdays.includes(d)} onClick={() => set({ weekdays: weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d].sort() })}>
                    {label[0]}
                  </button>
                ))}
              </div>
              <p className="hint" aria-live="polite">
                {daysText(weekdays)}
              </p>
            </fieldset>
          )}
        </section>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {(editing || step !== "modo") && (
        <div className="summary">
          <p aria-live="polite">
            {lacks ? (
              <span>{lacks}</span>
            ) : (
              <>
                {hasBible && pacing && dates && (
                  <span>
                    <b>{pacing}</b> até {formatShortDay(endsOn)}
                  </span>
                )}
                {hasBible && daily && (
                  <span>
                    <b>
                      {daily.perDay} {daily.perDay === 1 ? "capítulo" : "capítulos"} por dia
                    </b>{" "}
                    até {formatShortDay(daily.endsOn)}
                  </span>
                )}
                {usesBooks && count > 0 && dates && (
                  <span>
                    <b>{booksDays > 0 && editing!.due > 0 ? `${Math.ceil(editing!.due / booksDays)} ${Math.ceil(editing!.due / booksDays) === 1 ? "página" : "páginas"} por dia` : `${count} ${count === 1 ? "livro" : "livros"}`}</b> até {formatShortDay(booksUntil)}
                  </span>
                )}
                {step === "livros" && !editing && !count && <span>Nenhum livro escolhido ainda.</span>}
              </>
            )}
          </p>
          <div>
            {!editing && at > 0 && (
              <button type="button" className="button quiet" disabled={pending} onClick={() => history.back()}>
                Voltar
              </button>
            )}
            <button type="button" className="button main" disabled={Boolean(lacks) || pending} onClick={() => (last ? save() : go(at + 1))}>
              {pending ? "Salvando…" : editing ? "Salvar" : last ? "Criar plano" : step === "livros" && hasBible && !count ? "Seguir só com a Bíblia" : "Continuar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
