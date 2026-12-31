"use client";

import { useOptimistic, useState, useTransition } from "react";
import { markPassages } from "@/app/actions";
import type { MapEra, MapMoment } from "@/lib/bible-map";

type Picked = { book: string; chapters: number[] }[];

/** O mapa da leitura: cada era abre em momentos, e cada momento conta a história e tem os capítulos para marcar. */
export function HistoryMap({ eras: saved, open: marking }: { eras: MapEra[]; /** O plano já começou, e tocar marca como lido hoje. */ open: boolean }) {
  const [eras, flip] = useOptimistic(saved, change);
  const now = eras.flatMap((e) => e.moments.map((m) => ({ era: e.id, moment: m }))).find((x) => x.moment.done < x.moment.total);
  // Abre sozinho onde a leitura está. Depois, só a pessoa abre e fecha.
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(now && [now.era, `${now.era}/${now.moment.id}`]));
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const toggle = (id: string) => {
    const next = new Set(shown);
    if (!next.delete(id)) next.add(id);
    setShown(next);
  };
  const mark = (picked: Picked, on: boolean) =>
    start(async () => {
      flip({ picked, on });
      const result = await markPassages(picked, on ? "hoje" : "desfazer").catch(() => ({ error: "Não deu certo. Tente de novo." }));
      setError(result.error ?? "");
    });

  return (
    <div className="story-map">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ol>
        {eras.map((era) => {
          const isOpen = shown.has(era.id);
          return (
            <li key={era.id} className={`era ${era.tone}`}>
              <button type="button" className="era-head" aria-expanded={isOpen} onClick={() => toggle(era.id)}>
                <Ring done={era.done} total={era.total} />
                <span>
                  <b>{era.title}</b>
                  {era.when && <small>{era.when}</small>}
                </span>
                <Arrow />
              </button>
              {isOpen && (
                <ol className="branches">
                  {era.moments.map((m) => (
                    <li key={m.id} className={m.done === m.total ? "branch done" : m.id === now?.moment.id && era.id === now.era ? "branch now" : "branch"}>
                      <Branch moment={m} isOpen={shown.has(`${era.id}/${m.id}`)} onToggle={() => toggle(`${era.id}/${m.id}`)} marking={marking} mark={mark} />
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Branch({ moment: m, isOpen, onToggle, marking, mark }: { moment: MapMoment; isOpen: boolean; onToggle: () => void; marking: boolean; mark: (picked: Picked, on: boolean) => void }) {
  const left = m.runs.map((r) => ({ book: r.book, chapters: r.chapters.filter((c) => c.state === "falta").map((c) => c.chapter) })).filter((r) => r.chapters.length);
  const missing = m.total - m.done;
  const books = [...new Set(m.runs.map((r) => r.name))];
  return (
    <div className="moment">
      <button type="button" className="moment-head" aria-expanded={isOpen} onClick={onToggle}>
        <span>
          <b>{m.title}</b>
          <small>
            {books.length > 3 ? `${books.slice(0, 2).join(", ")} e mais ${books.length - 2}` : books.join(", ")} · {m.done === m.total ? "lido" : `${m.done} de ${m.total}`}
          </small>
        </span>
        <Arrow />
      </button>
      {isOpen && (
        <div className="moment-body">
          {m.story && <p>{m.story}</p>}
          <ul className="runs">
            {m.runs.map((r, i) => (
              <li key={i}>
                <small>{r.name}</small>
                <div>
                  {r.chapters.map((c) => (
                    <button
                      key={c.chapter}
                      type="button"
                      aria-label={`${r.name} ${c.chapter}`}
                      aria-pressed={c.state !== "falta"}
                      className={c.due ? "for-today" : undefined}
                      disabled={!marking || c.state === "lido"}
                      onClick={() => mark([{ book: r.book, chapters: [c.chapter] }], c.state === "falta")}
                    >
                      {c.chapter}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {marking && missing > 1 && (
            <button type="button" className="link" onClick={() => mark(left, true)}>
              Li todos os {missing} que faltam aqui
            </button>
          )}
          {m.doubt && (
            <aside className="debate">
              <b>O que se discute</b>
              <p>{m.doubt}</p>
            </aside>
          )}
          {m.skeptic && (
            <aside className="debate skeptic">
              <b>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M4 5h16v11h-8.5L7 20v-4H4z" />
                </svg>
                O cético comenta
              </b>
              <p>{m.skeptic}</p>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

/** Marca na tela antes de o servidor responder. */
function change(eras: MapEra[], { picked, on }: { picked: Picked; on: boolean }): MapEra[] {
  const keys = new Set(picked.flatMap((p) => p.chapters.map((c) => `${p.book} ${c}`)));
  return eras.map((era) => {
    const moments = era.moments.map((m) => {
      if (!m.runs.some((r) => r.chapters.some((c) => keys.has(`${r.book} ${c.chapter}`)))) return m;
      const runs = m.runs.map((r) => ({ ...r, chapters: r.chapters.map((c) => (keys.has(`${r.book} ${c.chapter}`) ? { ...c, state: on ? ("hoje" as const) : ("falta" as const) } : c)) }));
      return { ...m, runs, done: runs.reduce((n, r) => n + r.chapters.filter((c) => c.state !== "falta").length, 0) };
    });
    return { ...era, moments, done: moments.reduce((n, m) => n + m.done, 0) };
  });
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="arrow">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

/** Um anel que se fecha conforme a leitura anda. */
const Ring = ({ done, total }: { done: number; total: number }) => (
  <span className="era-ring" role="img" aria-label={`${done} de ${total} capítulos`}>
    <svg viewBox="0 0 36 36" aria-hidden>
      <circle cx="18" cy="18" r="15" />
      {done > 0 && <circle cx="18" cy="18" r="15" pathLength={100} strokeDasharray={`${(done / total) * 100} 100`} />}
    </svg>
    <i>{done === total ? "✓" : done ? `${Math.max(1, Math.floor((done / total) * 100))}%` : total}</i>
  </span>
);
