"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { booksIn, firstPeriod, periodName, periodsOf, summarize, type Period, type RetroBook } from "@/lib/retro";
import type { ReadDay } from "@/lib/checkins";
import { slidesOf, type RetroBadges } from "@/lib/retro-slides";
import { backgroundOf, drawSlide, DURATION, loadArt, LOOKS, slideFile, type Art, type Arts, type Look } from "@/lib/retro-draw";
import { Cover } from "./cover";
import { FullStage } from "./full-stage";
import { RetroVideo } from "./retro-video";
import { Sheet } from "./sheet";
import { save, sharesImages } from "@/lib/send-image";

/** O que a pessoa escolheu fica no aparelho, para a próxima vez. */
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setValue(JSON.parse(saved) as T);
    } catch {
      // Sem armazenamento, começa do padrão.
    }
  }, [key]);
  const store = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Vale só nesta visita.
    }
  };
  return [value, store] as const;
}

/** Acima disto a conta de páginas gastaria demais o limite grátis dos catálogos. */
const MAX_COUNTED = 40;

/** As páginas de cada livro, pedindo aos poucos o que ainda não sei, e a soma, que só vale com quase todos contados. */
function usePages(books: RetroBook[]) {
  const [known, setKnown] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    try {
      setKnown(JSON.parse(localStorage.getItem("retro-paginas") ?? "{}") as Record<string, number>);
    } catch {
      setKnown({});
    }
  }, []);
  const asked = useRef(new Set<string>());
  const unknown = books.filter((b) => !b.pages);
  const wanted = unknown.length <= MAX_COUNTED ? unknown.map((b) => b.id).join() : "";
  useEffect(() => {
    if (!known || !wanted) return;
    const next = wanted.split(",").filter((id) => known[id] === undefined && !asked.current.has(id)).slice(0, 5);
    if (!next.length) return;
    for (const id of next) asked.current.add(id);
    fetch(`/api/retrospectiva?livros=${next.join()}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ pages: Record<string, number> }>) : { pages: {} }))
      .catch(() => ({ pages: {} }))
      .then(({ pages }) =>
        setKnown((before) => {
          const all = { ...before, ...pages };
          try {
            localStorage.setItem("retro-paginas", JSON.stringify(all));
          } catch {
            // Pergunta de novo na próxima visita.
          }
          return all;
        }),
      );
  }, [known, wanted]);
  return useMemo(() => {
    const sizes = Object.fromEntries(books.flatMap((b) => (b.pages || known?.[b.id] ? [[b.id, b.pages || known![b.id]!]] : [])));
    const counts = Object.values(sizes);
    return { sizes, pages: counts.length && counts.length >= books.length * 0.8 ? counts.reduce((a, b) => a + b, 0) : null };
  }, [books, known]);
}

type Props = {
  books: RetroBook[];
  name: string;
  month: string;
  today: string;
  days: ReadDay[];
  badges: RetroBadges;
  /** Quantos estão como lidos sem ninguém dizer quando. */ unsure: number;
};

/** O Chrome não compartilha mais que isto de uma vez. */
const MOST_SHARED = 10;

export function Retro({ books, name, month, today, days, badges, unsure }: Props) {
  const periods = useMemo(() => periodsOf(books, month), [books, month]);
  const [period, setPeriod] = useState<Period>(() => firstPeriod(periods, month) ?? "tudo");
  const [look, setLook] = useStored<Look>("retro-visual", "noite");
  /** Só o que a pessoa mudou: livro escondido começa fora, e os outros dentro. */
  const [choices, setChoices] = useStored<Record<string, boolean>>("retro-livros", {});
  /** As partes que a pessoa tirou. */
  const [without, setWithout] = useStored<string[]>("retro-partes", []);
  const [index, setIndex] = useState(0);
  const [arts, setArts] = useState<Arts>(new Map());
  const [font, setFont] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [full, setFull] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** Quando a imagem de agora começou a entrar. Capa que chega depois não recomeça a animação. */
  const opened = useRef({ scene: "", at: 0 });

  const candidates = useMemo(() => booksIn(books, period), [books, period]);
  const isIn = (b: RetroBook) => choices[b.id] ?? !b.hidden;
  const chosen = useMemo(() => candidates.filter((b) => choices[b.id] ?? !b.hidden), [candidates, choices]);
  const { sizes, pages } = usePages(chosen);
  const parts = useMemo(
    () => (chosen.length ? slidesOf({ summary: summarize(chosen), period, name, pages, sizes, days, badges, today }) : []),
    [chosen, period, name, pages, sizes, days, badges, today],
  );
  const slides = useMemo(() => {
    const kept = parts.filter((s) => !without.includes(s.key));
    return kept.length ? kept : parts;
  }, [parts, without]);
  const at = Math.min(index, slides.length - 1);
  const slide = slides[at];

  useEffect(() => {
    const family = getComputedStyle(document.body).fontFamily;
    Promise.all([500, 800].map((w) => document.fonts.load(`${w} 40px ${family}`)))
      .catch(() => {})
      .then(() => setFont(family));
    setCanShare(sharesImages());
  }, []);

  const loading = useRef(new Map<string, Promise<Art | null>>());
  useEffect(() => {
    for (const b of chosen) {
      if (loading.current.has(b.id)) continue;
      const art = loadArt(b);
      loading.current.set(b.id, art);
      void art.then((art) => art && setArts((before) => new Map(before).set(b.id, art)));
    }
  }, [chosen]);

  useEffect(() => {
    if (!slide || !font || !canvas.current) return;
    const target = canvas.current;
    const scene = `${period} ${slide.key} ${full}`;
    if (opened.current.scene !== scene) opened.current = { scene, at: performance.now() };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const paint = () => {
      const time = still ? Infinity : performance.now() - opened.current.at;
      drawSlide(target, { slide, index: at, look, font, arts }, time < DURATION ? time : Infinity);
      if (time < DURATION) frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [slide, at, look, font, arts, period, full]);

  const allArts = async () => {
    const found = await Promise.all(chosen.map(async (b) => [b.id, await loading.current.get(b.id)] as const));
    return new Map(found.filter((f): f is [string, Art] => Boolean(f[1])));
  };

  const go = (to: number) => {
    setMessage("");
    setIndex(Math.min(slides.length - 1, Math.max(0, to)));
  };
  const make = (which: number[]) =>
    Promise.all(which.map((i) => slideFile({ slide: slides[i]!, index: i, look, font, arts }, `retrospectiva-${period}-${i + 1}.jpg`)));

  const send = async (which: number[], share: boolean) => {
    setBusy(true);
    setMessage("");
    try {
      const files = await make(which);
      if (share) await navigator.share({ files });
      else {
        for (const file of files) {
          save(file);
          // Sem pausa, o navegador guarda só a última.
          await new Promise((done) => setTimeout(done, 300));
        }
        setMessage(files.length === 1 ? "Imagem baixada." : `${files.length} imagens baixadas.`);
      }
    } catch (error) {
      // Fechar a janela de compartilhar não é erro.
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage(share ? "Não deu para abrir o compartilhamento. Tente baixar." : "Não deu para gerar a imagem. Tente de novo.");
    }
    setBusy(false);
  };
  const all = slides.map((_, i) => i);
  const story = slide && (
    <div className="story">
      <div className="story-steps" aria-hidden>
        {slides.map((s, i) => (
          <i key={s.key} className={i <= at ? "on" : undefined} />
        ))}
      </div>
      <canvas ref={canvas} width={1080} height={1920} role="img" aria-label={slide.alt} />
      <button type="button" className="story-side" aria-label="Imagem anterior" disabled={at === 0} onClick={() => go(at - 1)} />
      <button type="button" className="story-side next" aria-label="Próxima imagem" disabled={at === slides.length - 1} onClick={() => go(at + 1)} />
    </div>
  );

  return (
    <section className="retro">
      {unsure > 0 && (
        <div className="card year-ask">
          <h2>Quais você leu em {month.slice(0, 4)}?</h2>
          <p className="hint">
            {unsure === 1 ? "1 livro está como lido, mas sem a data da leitura." : `${unsure} livros estão como lidos, mas sem a data da leitura.`} Toque nos que são deste ano, e a retrospectiva sai certa.
          </p>
          <Link href="/retrospectiva/livros" className="button main">
            Escolher os de {month.slice(0, 4)}
          </Link>
        </div>
      )}
      <div className="chips wrap" role="group" aria-label="Período">
        {periods.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={p === period}
            onClick={() => {
              setPeriod(p);
              go(0);
            }}
          >
            {periodName(p).label} <small>{booksIn(books, p).filter(isIn).length}</small>
          </button>
        ))}
      </div>

      {!slide && <p className="empty">Nenhum livro escolhido neste período.</p>}
      {full && slide
        ? createPortal(
            <FullStage books={chosen} background={backgroundOf(look, at)} onStep={(by) => go(at + by)} onClose={() => setFull(false)}>
              {story}
            </FullStage>,
            document.body,
          )
        : story}
      {slide && (
        <>
          <p className="hint">
            {at + 1} de {slides.length}. Toque nos lados para trocar.
          </p>
          <button type="button" className="button quiet small" onClick={() => setFull(true)}>
            Ver em tela cheia
          </button>
        </>
      )}

      <div className="chips wrap" role="group" aria-label="Visual">
        {LOOKS.map((l) => (
          <button key={l.value} type="button" aria-pressed={l.value === look} onClick={() => setLook(l.value)}>
            {l.label}
          </button>
        ))}
      </div>
      <Sheet title="Livros da retrospectiva" triggerClass="link" trigger={`Escolher os livros (${chosen.length} de ${candidates.length})`}>
        <p className="hint">Desmarque o que você não quer mostrar. Livros escondidos começam de fora.</p>
        <ul className="rows">
          {candidates.map((b) => (
            <li key={b.id}>
              <label className="row">
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
                <span>
                  <b>{b.title}</b>
                  <small>{b.author}</small>
                  {b.hidden && <small>Escondido</small>}
                </span>
                <input type="checkbox" checked={isIn(b)} onChange={() => setChoices({ ...choices, [b.id]: !isIn(b) })} />
              </label>
            </li>
          ))}
        </ul>
      </Sheet>
      {parts.length > 1 && (
        <Sheet title="Partes da retrospectiva" triggerClass="link" trigger={`Escolher as partes (${slides.length} de ${parts.length})`}>
          <p className="hint">Desmarque a parte que você não quer nas imagens nem no vídeo.</p>
          <ul className="rows">
            {parts.map((s) => {
              const on = slides.includes(s);
              return (
                <li key={s.key}>
                  <label className="row part-row">
                    <span>
                      <b>{s.label}</b>
                    </span>
                    <input type="checkbox" checked={on} disabled={on && slides.length === 1} onChange={() => setWithout(on ? [...without.filter((k) => k !== s.key), s.key] : without.filter((k) => k !== s.key))} />
                  </label>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
      <Link href="/retrospectiva/livros" className="link">
        Dizer o que li em cada ano
      </Link>

      {slide && <RetroVideo without={without} slides={slides} books={chosen} look={look} font={font} name={`retrospectiva-${period}.mp4`} getArts={allArts} onSave={save} />}
      {slide && (
        <div className="retro-send">
          <button type="button" className="button quiet" disabled={busy || !font} onClick={() => send([at], canShare)}>
            {canShare ? "Compartilhar esta imagem" : "Baixar esta imagem"}
          </button>
          {canShare &&
            Array.from({ length: Math.ceil(slides.length / MOST_SHARED) }, (_, n) => all.slice(n * MOST_SHARED, (n + 1) * MOST_SHARED)).map((some) => (
              <button key={some[0]} type="button" className="button quiet" disabled={busy || !font} onClick={() => send(some, true)}>
                {some.length === slides.length ? `Compartilhar as ${slides.length}` : some.length === 1 ? `Compartilhar a ${some[0]! + 1}` : `Compartilhar da ${some[0]! + 1} à ${some.at(-1)! + 1}`}
              </button>
            ))}
          <button type="button" className={canShare ? "link" : "button quiet"} disabled={busy || !font} onClick={() => send(all, false)}>
            Baixar as {slides.length}
          </button>
          {canShare && <p className="hint">Na janela que abrir, escolha o Instagram.</p>}
          {message && <p role="status">{message}</p>}
        </div>
      )}
    </section>
  );
}
