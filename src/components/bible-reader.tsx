"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useOptimistic, useRef, useState, useTransition, type CSSProperties, type FormEvent, type ReactNode, type TouchEvent } from "react";
import { markChapters, markPassage } from "@/app/actions";
import { bibleBook, chapterKey, PARTS } from "@/lib/bible";
import type { PlanReading } from "@/lib/bible-reader";
import { offlineOwner } from "@/lib/offline";
import { flushMarks, keepMark, SENT, waitingMarks, withMarks, type Mark } from "@/lib/offline-marks";
import { findPlace, type Hit, isReadable, loadBook, neighbor, numberOf, type Place, plain, READABLE, searchText, TRANSLATION, type ChapterText, type Verse } from "@/lib/bible-text";
import type { Related } from "@/lib/bible-related";
import { BIBLICA, type NviChapter, type Piece, sliceLines, versesIn } from "@/lib/nvi-text";
import type { Original } from "@/lib/bible-words";
import { RelatedShelf } from "./related-shelf";
import { Sheet, useCloseSheet } from "./sheet";
import { ThemePicker } from "./theme-picker";
import { BackArrow } from "./way-back";

type Mode = "rolar" | "paginas";
type Version = "blivre" | "nvi";
/** A NVI vem um capítulo por vez, da internet, e não fica guardada. Sem ela, vale a Bíblia Livre. */
type Nvi = { key: string; chapter: NviChapter | null; /** Segundos até a YouVersion aceitar pedidos de novo. */ wait?: number; offline?: boolean };
type Note = string | Original | Piece[];
type Prefs = { mode: Mode; size: number; full: boolean; /** Mostra as palavras importantes no original. */ words: boolean; /** A tradução escolhida. */ version: Version };
type OriginalOf = (book: string, chapter: number, verse: Verse) => Original | undefined;
/** Onde a pessoa está. Com slice, é um trecho da leitura de hoje de um plano. */
type Spot = Place & { plan?: string; slice?: number; /** Abre neste versículo. */ verse?: number; /** Abre no fim, para quem veio de trás. */ end?: boolean; /** Abre nesta altura do capítulo, de 0 a 1. */ at?: number };

const SIZES = [1, 1.12, 1.25, 1.4, 1.6, 1.85];
const PREFS: Prefs = { mode: "rolar", size: 2, full: true, words: true, version: "blivre" };
const FAIL = "Não deu certo. Tente de novo.";

// Lugar, grifos e jeito de ler ficam só neste aparelho.
const read = <T,>(key: string, empty: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? empty;
  } catch {
    return empty;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Aba privada ou sem espaço: a leitura segue, só não fica guardada.
  }
};

const nameOf = (p: Place) => `${bibleBook(p.book)!.name} ${p.chapter}`;
const enterFull = () => void document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
const leaveFull = () => void (document.fullscreenElement && document.exitFullscreen().catch(() => {}));

export function BibleReader({ plans: sentPlans, first, at, readToday: sentToday, related, nvi: canNvi, className }: { plans: PlanReading[]; /** Abre na leitura de hoje deste plano. */ first: string | null; /** Abre neste capítulo, se ele existir. */ at: { book: string; chapter: number } | null; readToday: string[]; /** Os livros da estante sobre cada livro da Bíblia. */ related: Record<string, Related[]>; /** O app tem a chave da NVI. */ nvi: boolean; className: string }) {
  /** O que foi marcado sem internet e ainda espera para ir ao servidor. */
  const [waiting, setWaiting] = useState<Mark[]>([]);
  const { plans: saved, readToday: savedToday } = useMemo(() => withMarks(sentPlans, sentToday, waiting), [sentPlans, sentToday, waiting]);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [prefs, setPrefs] = useState(PREFS);
  const [marks, setMarks] = useState<Record<string, number[]>>({});
  const [text, setText] = useState<{ key: string; chapter: ChapterText | null } | "erro" | null>(null);
  const [nvi, setNvi] = useState<Nvi | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [originalOf, setOriginalOf] = useState<OriginalOf | null>(null);
  const [copied, setCopied] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [page, setPage] = useState({ now: 0, of: 1 });
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const [{ plans, readToday }, flip] = useOptimistic({ plans: saved, readToday: savedToday }, (now, change: { spot: Spot; on: boolean }) => {
    const { spot: s, on } = change;
    if (s.slice === undefined) return { ...now, readToday: on ? [...now.readToday, chapterKey(s)] : now.readToday.filter((k) => k !== chapterKey(s)) };
    return { ...now, plans: now.plans.map((p) => (p.id === s.plan ? { ...p, slices: p.slices.map((x, i) => (i === s.slice ? { ...x, done: on } : x)) } : p)) };
  });
  const pane = useRef<HTMLDivElement>(null);
  const columns = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  const swipe = useRef<{ x: number; y: number; first: boolean; last: boolean } | null>(null);
  const voice = useRef(0);

  const plan = spot?.plan ? plans.find((p) => p.id === spot.plan) : undefined;
  const slice = plan && spot?.slice !== undefined ? plan.slices[spot.slice] : undefined;
  const planSpot = (p: PlanReading, i: number): Spot => ({ book: p.slices[i]!.book, chapter: p.slices[i]!.chapter, plan: p.id, slice: i });
  const openPlan = (p: PlanReading) => planSpot(p, Math.max(0, p.slices.findIndex((s) => !s.done)));

  // Só no aparelho dá para saber onde a pessoa parou.
  useLayoutEffect(() => {
    const now = { ...PREFS, ...read<Partial<Prefs>>("biblia-jeito", {}) };
    setPrefs(now);
    setMarks(read("biblia-grifos", {}));
    const marked = waitingMarks(offlineOwner());
    setWaiting(marked);
    const today = withMarks(sentPlans, sentToday, marked).plans.find((p) => p.id === first);
    const stored = read<Spot | null>("biblia-lugar", null);
    const exists = (s: { book: string; chapter: number } | null) => s !== null && isReadable(s.book) && Number.isInteger(s.chapter) && s.chapter >= 1 && s.chapter <= bibleBook(s.book)!.chapters;
    setSpot(today ? openPlan(today) : at && exists(at) && !(stored?.book === at.book && stored.chapter === at.chapter) ? at : stored && exists(stored) ? { book: stored.book, chapter: stored.chapter, at: stored.at } : { book: "joao", chapter: 1 });
    // Vale quando a pessoa chega por um toque. Por um link direto, o navegador não deixa, e a tela fica normal.
    if (now.full) enterFull();
    return leaveFull;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = useCallback((to: Spot) => {
    setSpot(to);
    setPicked([]);
    setNote(null);
    setError("");
    setQuiet(false);
  }, []);
  const change = (next: Partial<Prefs>) => {
    const all = { ...prefs, ...next };
    setPrefs(all);
    write("biblia-jeito", all);
    if (next.full !== undefined) (next.full ? enterFull : leaveFull)();
  };

  const key = spot && chapterKey(spot);
  const [book, chapter] = [spot?.book, spot?.chapter];
  useEffect(() => {
    if (!book || !chapter) return;
    if (!isReadable(book)) return setText({ key: `${book} ${chapter}`, chapter: null });
    let gone = false;
    loadBook(book)
      .then((all) => !gone && setText({ key: `${book} ${chapter}`, chapter: all[chapter - 1]! }))
      .catch(() => !gone && setText("erro"));
    return () => {
      gone = true;
    };
  }, [book, chapter, attempt]);
  const wantsNvi = canNvi && prefs.version === "nvi" && Boolean(book && isReadable(book));
  useEffect(() => {
    if (!wantsNvi || !book || !chapter) return;
    const stop = new AbortController();
    const at = `${book} ${chapter}`;
    setNvi(null);
    fetch(`/api/nvi?livro=${book}&capitulo=${chapter}`, { cache: "no-store", signal: stop.signal })
      .then(async (r) => {
        if (r.status === 429) return setNvi({ key: at, chapter: null, wait: ((await r.json()) as { wait: number }).wait });
        if (!r.ok) throw new Error(`NVI: ${r.status}`);
        setNvi({ key: at, chapter: (await r.json()) as NviChapter });
      })
      .catch(() => !stop.signal.aborted && setNvi({ key: at, chapter: null, offline: !navigator.onLine }));
    return () => stop.abort();
  }, [wantsNvi, book, chapter, attempt]);
  useEffect(() => {
    const sent = () => setWaiting(waitingMarks(offlineOwner()));
    addEventListener(SENT, sent);
    return () => removeEventListener(SENT, sent);
  }, []);
  // As palavras chegam depois do texto, que não espera por elas.
  useEffect(() => {
    if (prefs.words) import("@/lib/bible-words").then((m) => setOriginalOf(() => m.originalOf), () => {});
  }, [prefs.words]);
  const nviHere = wantsNvi && nvi?.key === key ? nvi : null;
  /** Sem internet, aparece a Bíblia Livre, com o aviso. Com internet, a pessoa escolhe: o nome no topo é sempre o do texto na tela. */
  const fellBack = Boolean(nviHere?.offline);
  const refused = Boolean(nviHere && !nviHere.chapter && !fellBack);
  const inNvi = wantsNvi && !fellBack;
  const livre = text && text !== "erro" && text.key === key ? text : null;
  const ready = inNvi ? nviHere : livre;
  const lines = useMemo(() => (inNvi && nviHere?.chapter ? (slice ? sliceLines(nviHere.chapter.lines, slice.from, slice.end ? Infinity : slice.to) : nviHere.chapter.lines) : []), [inNvi, nviHere, slice]);
  const numbers = inNvi ? versesIn(lines) : [];
  const verses = (inNvi ? null : livre)?.chapter?.verses.filter((v) => !slice || (numberOf(v) >= slice.from && (slice.end || numberOf(v) <= slice.to))) ?? [];
  const isPart = Boolean(slice && (inNvi ? nviHere?.chapter && numbers.length < versesIn(nviHere.chapter.lines).length : livre?.chapter && verses.length < livre.chapter.verses.length));
  const lastVerse = inNvi ? numbers.at(-1) : verses.length ? numberOf(verses.at(-1)!) : undefined;

  const measure = useCallback(() => {
    const [box, flow] = [pane.current, columns.current];
    if (!box || !flow) return;
    const of = prefs.mode === "paginas" ? Math.max(1, Math.round(flow.scrollWidth / box.clientWidth)) : 1;
    setPage((p) => ({ now: Math.min(p.now, of - 1), of }));
  }, [prefs.mode]);

  // Põe o texto no ponto certo quando muda o capítulo ou o jeito de ler.
  useLayoutEffect(() => {
    const box = pane.current;
    if (!ready || !box || !spot) return;
    measure();
    const [wide, tall] = [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight];
    const to = spot.end ? 1 : (spot.at ?? 0);
    if (spot.verse) box.querySelector(`[data-verse="${spot.verse}"]`)?.scrollIntoView({ block: "center", inline: "start", behavior: "instant" });
    // As páginas de trás só existem depois da conta, então a posição espera a próxima pintura.
    else if (prefs.mode === "paginas") requestAnimationFrame(() => box.scrollTo({ left: to * (box.scrollWidth - box.clientWidth || wide), behavior: "instant" }));
    else box.scrollTo({ top: to * tall, behavior: "instant" });
    last.current = box.scrollTop;
  }, [ready, spot, prefs.mode, measure]);

  useEffect(() => {
    measure();
    void document.fonts?.ready.then(measure);
    const watcher = new ResizeObserver(measure);
    if (pane.current) watcher.observe(pane.current);
    return () => watcher.disconnect();
  }, [measure, ready, prefs.size]);

  // Guarda o lugar. A leitura de um plano não mexe nele: ela sempre abre no que falta hoje.
  useEffect(() => {
    if (spot && spot.slice === undefined && isReadable(spot.book)) write("biblia-lugar", { book: spot.book, chapter: spot.chapter, at: spot.at });
  }, [spot]);

  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), [spot]);
  const scrolled = () => {
    const box = pane.current!;
    if (prefs.mode === "paginas") {
      const now = Math.round(box.scrollLeft / box.clientWidth);
      if (now !== page.now) setNote(null);
      setPage((p) => ({ ...p, now }));
    } else {
      const by = box.scrollTop - last.current;
      if (Math.abs(by) > 12) {
        setQuiet(by > 0 && box.scrollTop > 60);
        last.current = box.scrollTop;
      }
    }
    clearTimeout(timer.current);
    if (!spot || spot.slice !== undefined) return;
    timer.current = window.setTimeout(() => {
      const [room, at] = prefs.mode === "paginas" ? [box.scrollWidth - box.clientWidth, box.scrollLeft] : [box.scrollHeight - box.clientHeight, box.scrollTop];
      write("biblia-lugar", { book: spot.book, chapter: spot.chapter, at: room > 0 ? Math.min(1, at / room) : 0 });
    }, 300);
  };

  /** O vizinho: o próximo trecho do plano ou, fora dele, o próximo capítulo. */
  const beside = (by: 1 | -1): Spot | null => {
    if (!spot) return null;
    if (plan && spot.slice !== undefined && plan.slices[spot.slice + by]) return planSpot(plan, spot.slice + by);
    return isReadable(spot.book) ? neighbor(spot, by) : null;
  };
  const step = (by: 1 | -1) => {
    const box = pane.current;
    if (prefs.mode === "paginas" && box && page.now + by >= 0 && page.now + by < page.of) return box.scrollTo({ left: (page.now + by) * box.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    const to = beside(by);
    if (to) go({ ...to, end: by < 0 && prefs.mode === "paginas" });
  };
  const hasNext = (prefs.mode === "paginas" && page.now < page.of - 1) || beside(1);
  const hasBack = (prefs.mode === "paginas" && page.now > 0) || beside(-1);

  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight") latest.current(1);
      else if (e.key === "ArrowLeft") latest.current(-1);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, []);
  // Passar o dedo na última página vai para o capítulo seguinte, e na primeira, para o anterior.
  const touched = (e: TouchEvent) => {
    const t = e.changedTouches[0]!;
    if (e.type === "touchstart") swipe.current = prefs.mode === "paginas" ? { x: t.clientX, y: t.clientY, first: page.now === 0, last: page.now === page.of - 1 } : null;
    else if (swipe.current) {
      const [x, y] = [t.clientX - swipe.current.x, t.clientY - swipe.current.y];
      if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.5 && (x < 0 ? swipe.current.last : swipe.current.first)) step(x < 0 ? 1 : -1);
      swipe.current = null;
    }
  };

  const mine = (key && marks[key]) || [];
  const allMarked = picked.length > 0 && picked.every((n) => mine.includes(n));
  const pick = (n: number) => {
    if (getSelection()?.toString()) return;
    setNote(null);
    setPicked(picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n].sort((a, b) => a - b));
  };
  const paint = () => {
    const next = { ...marks, [key!]: allMarked ? mine.filter((n) => !picked.includes(n)) : [...new Set([...mine, ...picked])] };
    if (!next[key!]!.length) delete next[key!];
    setMarks(next);
    write("biblia-grifos", next);
    setPicked([]);
  };
  const copy = async () => {
    const chosen = verses.filter((v) => picked.includes(numberOf(v)));
    const quote = `${chosen.map((v) => plain(v.text)).join(" ")}\n${nameOf(spot!)}.${chosen.map((v) => v.n).join(", ")} (${TRANSLATION})`;
    const ok = await navigator.clipboard?.writeText(quote).then(() => true, () => false);
    setPicked([]);
    if (!ok) return setError("O navegador não deixou copiar.");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const hush = useCallback(() => {
    voice.current++;
    window.speechSynthesis?.cancel();
    setSpeaking(null);
  }, []);
  useEffect(() => hush, [hush, spot, inNvi]);
  /** A voz do próprio aparelho, um versículo por vez. Começa no que estiver escolhido. */
  const speak = () => {
    if (speaking !== null) return hush();
    const synth = window.speechSynthesis;
    if (!synth) return setError("Este navegador não lê em voz alta.");
    setError("");
    const turn = ++voice.current;
    synth.cancel();
    const say = (i: number) => {
      const v = verses[i];
      if (turn !== voice.current) return;
      if (!v) return setSpeaking(null);
      const line = new SpeechSynthesisUtterance(plain(v.text));
      line.lang = "pt-BR";
      const portuguese = synth.getVoices().find((x) => /^pt[-_]br/i.test(x.lang));
      if (portuguese) line.voice = portuguese;
      line.onend = () => say(i + 1);
      line.onerror = () => {
        if (turn !== voice.current) return;
        setSpeaking(null);
        setError("A voz do aparelho falhou. Veja se ele tem voz em português.");
      };
      setSpeaking(numberOf(v));
      pane.current?.querySelector(`[data-verse="${numberOf(v)}"]`)?.scrollIntoView({ block: "center", inline: "start", behavior: "smooth" });
      synth.speak(line);
    };
    say(Math.max(0, verses.findIndex((v) => numberOf(v) === Math.min(...picked))));
    setPicked([]);
  };

  const done = slice ? slice.done : Boolean(key && readToday.includes(key));
  const label = spot ? (isPart ? `${nameOf(spot)}.${slice!.from} a ${slice!.end ? lastVerse : slice!.to}` : nameOf(spot)) : "";
  const mark = () =>
    start(async () => {
      const here = spot!;
      flip({ spot: here, on: !done });
      // O que espera vai antes, para não passar por cima desta.
      if (waiting.length) await flushMarks(offlineOwner()).catch(() => false);
      const { done: _, ...part } = slice ?? { done };
      const result = await (slice ? markPassage([part as Omit<typeof slice, "done">], !done) : markChapters(here.book, [here.chapter], done ? "desfazer" : "hoje")).catch(() => {
        // Sem internet, a marca espera no aparelho. No navegador comum, que não guarda, vale o aviso de erro.
        if (!keepMark(offlineOwner(), { on: !done, book: here.book, chapter: here.chapter, ...(slice && { slice: part as Omit<typeof slice, "done"> }) })) return { error: FAIL };
        start(() => setWaiting(waitingMarks(offlineOwner())));
        return { error: "" };
      });
      setError(result.error ?? "");
    });
  const left = plan?.slices.filter((s) => !s.done).length ?? 0;
  const next = beside(1);
  const inPlans = slice || !key ? [] : plans.filter((p) => p.slices.some((s) => chapterKey(s) === key));

  const paragraphs: Verse[][] = [];
  for (const v of verses) {
    if (v.opens || !paragraphs.length) paragraphs.push([v]);
    else paragraphs.at(-1)!.push(v);
  }

  return (
    <main className={`bible-reader ${className}`} data-mode={prefs.mode} data-quiet={(quiet && !picked.length) || undefined} style={{ "--size": `${SIZES[prefs.size] ?? SIZES[2]}rem` } as CSSProperties}>
      <header>
        <BackArrow href={spot?.plan ? `/planos/${spot.plan}` : "/biblia"} />
        <div className="reader-pill">
          <Sheet
            title="Ir para"
            triggerLabel={`${spot ? nameOf(spot) : ""}. Escolher outro capítulo`}
            triggerClass="where"
            trigger={
              spot && (
                <>
                  <span>{bibleBook(spot.book)!.name}</span> {spot.chapter}
                </>
              )
            }
          >
            <Picker spot={spot} plans={plans} onPlan={(p) => go(openPlan(p))} onPick={go} />
          </Sheet>
          <Sheet title="Tradução" trigger={inNvi ? "NVI" : "BLivre"} triggerClass="version" triggerLabel={canNvi ? "Trocar a tradução" : "Sobre esta tradução"}>
            {canNvi && <Versions now={prefs.version} onPick={(version) => (setPicked([]), setNote(null), change({ version }))} />}
            {canNvi && prefs.version === "nvi" ? <AboutNvi copyright={nvi?.chapter?.copyright} /> : <About />}
          </Sheet>
        </div>
        {!inNvi && (
          <button type="button" aria-label={speaking === null ? "Ouvir o capítulo" : "Parar de ouvir"} aria-pressed={speaking !== null} disabled={!verses.length} onClick={speak}>
            <svg viewBox="0 0 24 24" aria-hidden>
              {speaking === null ? <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10" /> : <path d="M7 7h10v10H7z" />}
            </svg>
          </button>
        )}
        <Sheet title="Jeito de ler" triggerClass="letters" triggerLabel="Letra e jeito de ler" trigger={<span aria-hidden>AA</span>}>
          <div className="reader-prefs">
            <div className="chips wrap" role="group" aria-label="Como passar o texto">
              <button type="button" aria-pressed={prefs.mode === "rolar"} onClick={() => change({ mode: "rolar" })}>
                Rolar
              </button>
              <button type="button" aria-pressed={prefs.mode === "paginas"} onClick={() => change({ mode: "paginas" })}>
                Páginas
              </button>
            </div>
            <div className="letter-size" role="group" aria-label="Tamanho da letra">
              <button type="button" className="round" aria-label="Letra menor" disabled={prefs.size <= 0} onClick={() => change({ size: prefs.size - 1 })}>
                <small>A</small>
              </button>
              <p style={{ fontSize: `${SIZES[prefs.size] ?? SIZES[2]}rem` }}>No princípio</p>
              <button type="button" className="round" aria-label="Letra maior" disabled={prefs.size >= SIZES.length - 1} onClick={() => change({ size: prefs.size + 1 })}>
                A
              </button>
            </div>
            <label className="check">
              <input type="checkbox" checked={prefs.full} onChange={(e) => change({ full: e.target.checked })} />
              Tela cheia
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.words} onChange={(e) => change({ words: e.target.checked })} />
              <span>
                Palavras importantes no original
                <small>Pontilhadas no texto{canNvi && " da Bíblia Livre"}. Toque para ver o hebraico, o aramaico ou o grego.</small>
              </span>
            </label>
            <ThemePicker />
          </div>
        </Sheet>
        <Sheet title="Buscar" trigger={<Lens />} triggerClass="lens" triggerLabel="Buscar na Bíblia">
          <Search onPick={go} other={inNvi} />
        </Sheet>
      </header>

      <div ref={pane} className="reader-pane" onScroll={scrolled} onTouchStart={touched} onTouchEnd={touched}>
        <div ref={columns} className="reader-flow">
          {text === "erro" && !inNvi ? (
            <div className="reader-end">
              <p role="alert">Não deu para baixar o texto. Veja a sua internet.</p>
              <button type="button" className="button quiet" onClick={() => (setText(null), setAttempt(attempt + 1))}>
                Tentar de novo
              </button>
            </div>
          ) : !ready || !spot ? (
            <p role="status">Abrindo…</p>
          ) : (
            <>
              <h1>{label}</h1>
              {plan && (
                <p className="reader-plan">
                  {plan.name}, {spot.slice! + 1} de {plan.slices.length} hoje
                </p>
              )}
              {inPlans.length > 0 && <p className="reader-plan">Na leitura de hoje: {inPlans.map((p) => p.name).join(", ")}</p>}
              {fellBack && (
                <p className="reader-plan" role="status">
                  A NVI precisa de internet. Este é o texto da {TRANSLATION}.{" "}
                  <button type="button" className="link" onClick={() => setAttempt(attempt + 1)}>
                    Tentar de novo
                  </button>
                </p>
              )}
              {refused ? (
                <div className="reader-end">
                  <p role="alert">{nviHere?.wait ? `A NVI chegou ao limite de pedidos da YouVersion. Tente de novo em ${nviHere.wait > 90 ? `${Math.ceil(nviHere.wait / 60)} minutos` : "um minuto"}.` : "A NVI não abriu agora."}</p>
                  <button type="button" className="button main" onClick={() => change({ version: "blivre" })}>
                    Ler na {TRANSLATION}
                  </button>
                  <button type="button" className="button quiet" onClick={() => setAttempt(attempt + 1)}>
                    Tentar de novo
                  </button>
                </div>
              ) : inNvi ? (
                lines.map((line, i) => (
                  <p key={i} className="nvi-line" data-kind={line.kind} data-head={line.head || undefined} role={line.head && /^(s|ms)\d?$/.test(line.kind) ? "heading" : undefined} aria-level={line.head && /^(s|ms)\d?$/.test(line.kind) ? 2 : undefined}>
                    {line.parts.map((part, j) => {
                      const n = part.verse;
                      const words = <Pieces pieces={part.pieces} onNote={(note) => (setPicked([]), setNote(note))} />;
                      if (n === null) return <Fragment key={j}>{words}</Fragment>;
                      return (
                        <span key={j} data-verse={n} className={mine.includes(n) ? "painted" : undefined} data-picked={picked.includes(n) || undefined} onClick={() => pick(n)}>
                          {part.label && (
                            <button type="button" className="verse-number" aria-label={`Versículo ${part.label}`} aria-pressed={picked.includes(n)}>
                              {part.label}
                            </button>
                          )}
                          {words}
                        </span>
                      );
                    })}
                  </p>
                ))
              ) : livre?.chapter ? (
                <>
                  {livre.chapter.title && !(isPart && slice!.from > 1) && <p className="psalm-title">{livre.chapter.title}</p>}
                  {paragraphs.map((list) => (
                    <p key={numberOf(list[0]!)}>
                      {list.map((v) => {
                        const n = numberOf(v);
                        return (
                          <Fragment key={n}>
                            <span
                              data-verse={n}
                              className={mine.includes(n) ? "painted" : undefined}
                              data-picked={picked.includes(n) || speaking === n || undefined}
                              onClick={() => pick(n)}
                            >
                              <button type="button" className="verse-number" aria-label={`Versículo ${v.n}`} aria-pressed={picked.includes(n)}>
                                {v.n}
                              </button>
                              <Words verse={v} original={(prefs.words && originalOf?.(spot.book, spot.chapter, v)) || undefined} onNote={(text) => (setPicked([]), setNote(text))} />
                            </span>{" "}
                          </Fragment>
                        );
                      })}
                    </p>
                  ))}
                </>
              ) : (
                <p>A {TRANSLATION} não tem este livro. Leia na sua Bíblia e marque aqui.</p>
              )}
              <div className="reader-end">
                <button type="button" className={done || refused ? "button quiet" : "button main"} disabled={saving} onClick={mark}>
                  {done ? "Lido hoje. Desmarcar" : "Marcar como lido"}
                </button>
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                {waiting.length > 0 && <p className="hint">Sem internet, a marca fica guardada aqui e vai para a sua conta quando ela voltar.</p>}
                {plan && left === 0 && (
                  <p role="status">
                    <b>Leitura de hoje concluída.</b> <Link href={`/planos/${plan.id}`}>Ver o plano</Link>
                  </p>
                )}
                {isPart && (
                  <button type="button" className="link" onClick={() => go({ book: spot.book, chapter: spot.chapter })}>
                    Ver o capítulo inteiro
                  </button>
                )}
                {next && (
                  <button type="button" className="link" onClick={() => go(next)}>
                    Próximo: {nameOf(next)}
                  </button>
                )}
                {inNvi && nviHere?.chapter && <p className="nvi-rights">{nviHere.chapter.copyright}</p>}
                <RelatedShelf about={bibleBook(spot.book)!.name} books={related[spot.book]} chapters={[spot.chapter]} />
              </div>
            </>
          )}
        </div>
        {prefs.mode === "paginas" && Array.from({ length: page.of }, (_, i) => <i key={i} className="page-stop" style={{ left: `${i * 100}%` }} />)}
      </div>

      <footer>
        <button type="button" className="round" aria-label={prefs.mode === "paginas" ? "Página anterior" : "Capítulo anterior"} disabled={!hasBack} onClick={() => step(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        {picked.length > 0 ? (
          <div className="reader-tools" role="group" aria-label="Versículos escolhidos">
            <button type="button" onClick={paint}>
              {allMarked ? "Tirar grifo" : "Grifar"}
            </button>
            {!inNvi && (
              <button type="button" onClick={copy}>
                Copiar
              </button>
            )}
          </div>
        ) : Array.isArray(note) ? (
          <button type="button" className="reader-note" onClick={() => setNote(null)}>
            <Pieces pieces={note} />
          </button>
        ) : note && typeof note !== "string" ? (
          <OriginalCard original={note} onClose={() => setNote(null)} />
        ) : note ? (
          <button type="button" className="reader-note" aria-label={`Nota: ${note}. Fechar`} onClick={() => setNote(null)}>
            {note}
          </button>
        ) : copied ? (
          <span role="status">Copiado</span>
        ) : prefs.mode === "paginas" && page.of > 1 ? (
          <span>
            {page.now + 1} de {page.of}
          </span>
        ) : (
          <i />
        )}
        <button type="button" className="round" aria-label={prefs.mode === "paginas" ? "Próxima página" : "Próximo capítulo"} disabled={!hasNext} onClick={() => step(1)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
        {inNvi && (
          <a className="nvi-credit" href={BIBLICA} target="_blank" rel="noreferrer">
            NVI® © Biblica
          </a>
        )}
      </footer>
    </main>
  );
}

const Lens = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M15.5 15.5L20 20" />
  </svg>
);

/** O texto de um versículo: em itálico, o que os tradutores puseram, e um asterisco em cada nota. */
function Words({ verse, original, onNote }: { verse: Verse; original?: Original; onNote: (note: string | Original) => void }) {
  let note = 0;
  let waiting = original;
  let added = false;
  const parts: ReactNode[] = [];
  // Atos 28.29 veio só com a nota.
  if (!plain(verse.text).trim()) parts.push("(sem texto nesta edição)");
  verse.text.split(/([*^])/).forEach((part, i) => {
    if (part === "*") added = !added;
    else if (part === "^") {
      const text = verse.notes[note++]!;
      parts.push(
        <button
          key={i}
          type="button"
          className="note-mark"
          aria-label="Ver a nota"
          onClick={(e) => {
            e.stopPropagation();
            onNote(text);
          }}
        >
          *
        </button>,
      );
    } else if (waiting && part.includes(waiting.phrase)) {
      const [word, at] = [waiting, part.indexOf(waiting.phrase)];
      waiting = undefined;
      parts.push(
        part.slice(0, at),
        <span
          key={i}
          role="button"
          tabIndex={0}
          className="original-word"
          aria-label={`${word.phrase}. Ver no original`}
          onClick={(e) => {
            e.stopPropagation();
            onNote(word);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            onNote(word);
          }}
        >
          {word.phrase}
        </span>,
        part.slice(at + word.phrase.length),
      );
    } else if (part) parts.push(added ? <em key={i}>{part}</em> : part);
  });
  return parts;
}

/** O texto da NVI como veio: cada estilo da edição vira um data-style, e cada nota, um asterisco. */
function Pieces({ pieces, onNote }: { pieces: Piece[]; onNote?: (note: Piece[]) => void }) {
  return pieces.map((p, i) =>
    "note" in p ? (
      <button
        key={i}
        type="button"
        className="note-mark"
        aria-label="Ver a nota"
        onClick={(e) => {
          e.stopPropagation();
          onNote?.(p.note);
        }}
      >
        *
      </button>
    ) : p.style ? (
      <span key={i} data-style={p.style}>
        {p.text}
      </span>
    ) : (
      p.text
    ),
  );
}

/** A palavra no original e o que ela muda na leitura. */
const OriginalCard = ({ original: o, onClose }: { original: Original; onClose: () => void }) => (
  <aside className="original-card" role="status">
    <button type="button" aria-label="Fechar" onClick={onClose}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
    <p>
      <b lang={o.language === "grego" ? "grc" : o.language === "aramaico" ? "arc" : "he"} dir="auto">
        {o.word}
      </b>
      <em>{o.sound}</em>
      <small>{o.language}</small>
    </p>
    <p>
      “{o.phrase}”: <b>{o.means}</b>
    </p>
    <p>{o.note}</p>
  </aside>
);

function Picker({ spot, plans, onPlan, onPick }: { spot: Spot | null; plans: PlanReading[]; onPlan: (p: PlanReading) => void; onPick: (to: Spot) => void }) {
  const close = useCloseSheet();
  const [open, setOpen] = useState(spot?.book);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Com chaves: no Chrome novo, scrollIntoView devolve uma promessa, e o React a tomaria por uma limpeza.
    box.current?.querySelector('[aria-expanded="true"]')?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div ref={box} className="reader-picker">
      {plans.map((p) => {
        const left = p.slices.filter((s) => !s.done).length;
        return (
          <button key={p.id} type="button" className="button quiet" onClick={() => (onPlan(p), close?.())}>
            {p.name}: {left ? `${left} de ${p.slices.length} para ler hoje` : "tudo lido hoje"}
          </button>
        );
      })}
      {PARTS.filter((p) => p.id !== "deutero").map((part) => (
        <section key={part.id}>
          <h3>{part.label}</h3>
          <ul>
            {READABLE.filter((b) => b.part === part.id).map((b) => (
              <li key={b.id}>
                <button type="button" aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? undefined : b.id)}>
                  {b.name}
                </button>
                {open === b.id && (
                  <div className="chapter-grid" role="group" aria-label={`Capítulos de ${b.name}`}>
                    {Array.from({ length: b.chapters }, (_, i) => (
                      <button key={i} type="button" aria-label={`${b.name} ${i + 1}`} aria-current={(spot?.book === b.id && spot.chapter === i + 1) || undefined} onClick={() => (onPick({ book: b.id, chapter: i + 1 }), close?.())}>
                        {i + 1}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const SHOWN = 60;

function Search({ onPick, other }: { onPick: (to: Spot) => void; /** A pessoa lê em outra tradução. */ other: boolean }) {
  const close = useCloseSheet();
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [state, setState] = useState<"" | "buscando" | "erro">("");
  const pick = (to: Spot) => {
    onPick(to);
    close?.();
  };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    const place = findPlace(text);
    // "Amós" e "João 3" são lugares. "amor" não é nome de livro e vira busca.
    if (place) return pick(place);
    if (text.length < 3) return;
    setState("buscando");
    try {
      const all = await Promise.all(READABLE.map(async (b) => ({ book: b.id, chapters: await loadBook(b.id) })));
      setHits(searchText(text, all));
      setState("");
    } catch {
      setState("erro");
    }
  };
  return (
    <div className="reader-search">
      <form onSubmit={submit} role="search">
        <input name="q" type="search" enterKeyHint="search" autoComplete="off" autoFocus placeholder="João 3.16 ou uma palavra" aria-label="Passagem ou palavras" />
        <button className="button main small" disabled={state === "buscando"}>
          {state === "buscando" ? "Buscando…" : "Buscar"}
        </button>
      </form>
      {other && <p className="hint">As palavras são buscadas na {TRANSLATION}. O versículo abre na NVI.</p>}
      {state === "erro" && (
        <p className="error" role="alert">
          Não deu para baixar o texto. Veja a sua internet.
        </p>
      )}
      {hits && (
        <>
          <p className="hint" role="status">
            {hits.length === 0 ? "Nenhum versículo com isso." : `${hits.length.toLocaleString("pt-BR")} ${hits.length === 1 ? "versículo" : "versículos"}${hits.length > SHOWN ? `, aqui estão os ${SHOWN} primeiros` : ""}`}
          </p>
          <ul>
            {hits.slice(0, SHOWN).map((h) => (
              <li key={`${chapterKey(h)}.${h.verse.n}`}>
                <button type="button" onClick={() => pick({ book: h.book, chapter: h.chapter, verse: numberOf(h.verse) })}>
                  <b>
                    {nameOf(h)}.{h.verse.n}
                  </b>
                  {plain(h.verse.text)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Versions({ now, onPick }: { now: Version; onPick: (version: Version) => void }) {
  return (
    <div className="chips wrap" role="group" aria-label="Tradução">
      <button type="button" aria-pressed={now === "blivre"} onClick={() => onPick("blivre")}>
        {TRANSLATION}
      </button>
      <button type="button" aria-pressed={now === "nvi"} onClick={() => onPick("nvi")}>
        NVI
      </button>
    </div>
  );
}

const AboutNvi = ({ copyright }: { copyright?: string }) => (
  <>
    <p>A Nova Versão Internacional, da <a href={BIBLICA} target="_blank" rel="noreferrer">Biblica</a>, entregue pela YouVersion.</p>
    {copyright && <p className="nvi-rights">{copyright}</p>}
    <p className="hint">Só abre com internet, e a YouVersion limita quantos capítulos o app pede. Sem internet, aparece a {TRANSLATION}. Ouvir, copiar e ver as palavras no original ficam na {TRANSLATION}. Os grifos valem nas duas.</p>
  </>
);

const About = () => (
  <>
    <p>A Almeida de 1819 atualizada para o português do Brasil, a partir do Texto Recebido.</p>
    <p>
      © 2018 Diego Santos, Mario Sérgio e Marco Teles, <a href="http://sites.google.com/site/biblialivre/">Bíblia Livre</a>, sob a licença{" "}
      <a href="http://creativecommons.org/licenses/by/3.0/br/">Creative Commons Atribuição 3.0 Brasil</a>. O arquivo veio do <a href="https://ebible.org/porbr2018/">eBible.org</a>.
    </p>
    <p className="hint">As palavras em itálico foram postas pelos tradutores, e o asterisco abre uma nota deles. A divisão em parágrafos é deste app.</p>
    <p className="hint">As notas das palavras no original foram escritas com IA, sem revisão de especialista. Cada palavra foi conferida no texto hebraico, aramaico ou grego do eBible.org.</p>
  </>
);
