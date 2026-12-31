"use client";

import { useOptimistic, useState, useTransition } from "react";
import { markChapters, setBibleBooks } from "@/app/actions";
import { BIBLE, PARTS, SHELVES, type BibleBook } from "@/lib/bible";
import { Sheet } from "./sheet";

/** Os capítulos lidos de cada livro. */
type Reads = Record<string, number[]>;
type When = "hoje" | "antes";

/** Todos os livros da Bíblia, com um quadradinho para cada capítulo. Tocar em um livro abre os capítulos. Também dá para marcar vários livros inteiros de uma vez. */
export function BibleMap({ reads, when }: { reads: Reads; when: When }) {
  const [picking, setPicking] = useState(false);
  /** Só os livros que a pessoa mudou. */
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const count = (b: BibleBook) => reads[b.id]?.length ?? 0;
  const isFull = (b: BibleBook) => count(b) === b.chapters;
  const isOn = (b: BibleBook) => isFull(b) !== changed.has(b.id);
  const added = BIBLE.filter((b) => changed.has(b.id) && !isFull(b));
  const removed = BIBLE.filter((b) => changed.has(b.id) && isFull(b));
  const flip = (id: string) => {
    const next = new Set(changed);
    if (!next.delete(id)) next.add(id);
    setChanged(next);
  };
  const stop = () => {
    setPicking(false);
    setChanged(new Set());
    setError("");
  };
  const save = () =>
    start(async () => {
      const result = await setBibleBooks(added.map((b) => b.id), removed.map((b) => b.id)).catch(() => ({ error: "Não deu certo. Tente de novo." }));
      if (result.error) setError(result.error);
      else stop();
    });

  const row = (b: BibleBook) => {
    const read = new Set(reads[b.id]);
    const on = picking && isOn(b);
    return (
      <>
        <span>
          <b>{b.name}</b>
          <small>{picking ? (on ? "Lido" : "Não li") : isFull(b) ? "Lido" : `${read.size} de ${b.chapters}`}</small>
        </span>
        <span className="squares" aria-hidden>
          {Array.from({ length: b.chapters }, (_, i) => (
            <i key={i} className="square" data-level={(picking && changed.has(b.id) ? on : read.has(i + 1)) ? 4 : 0} />
          ))}
        </span>
      </>
    );
  };

  const list = (books: BibleBook[]) => (
    <ul className="bible-rows">
      {books.map((b) => (
        <li key={b.id} className={b.chapters > 60 ? "long" : undefined}>
          {picking ? (
            <button type="button" className="bible-row" aria-pressed={isOn(b)} disabled={pending} onClick={() => flip(b.id)}>
              {row(b)}
            </button>
          ) : (
            <Sheet title={b.name} triggerClass="bible-row" trigger={row(b)}>
              <Chapters book={b} read={reads[b.id] ?? []} when={when} />
            </Sheet>
          )}
        </li>
      ))}
    </ul>
  );

  /** Os grupos só têm título na tela larga. No celular, a lista segue direto. */
  const grid = (part: string) => (
    <div className="bible-shelves">
      {SHELVES.filter((s) => s.books[0]!.part === part).map((s) => (
        <div key={s.id} className={`bible-shelf ${s.tone}`}>
          {part !== "deutero" && (
            <h3>
              {s.title} <small>{s.books.filter(isFull).length} de {s.books.length}</small>
            </h3>
          )}
          {list(s.books)}
        </div>
      ))}
    </div>
  );

  return (
    <section className="bible">
      {picking ? (
        <p className="hint">Toque nos livros que você já leu inteiros e salve no fim.</p>
      ) : (
        <button type="button" className="button quiet" onClick={() => setPicking(true)}>
          Marcar livros que já li
        </button>
      )}
      {PARTS.map((p) =>
        p.id === "deutero" ? (
          <details key={p.id}>
            <summary>{p.label}, das Bíblias católicas</summary>
            {grid(p.id)}
          </details>
        ) : (
          <div key={p.id} className="group">
            <h2>{p.label}</h2>
            {grid(p.id)}
          </div>
        ),
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {picking && (
        <div className="pair sticky">
          <button type="button" className="button quiet" disabled={pending} onClick={stop}>
            Cancelar
          </button>
          <button type="button" className="button main" disabled={pending || !changed.size} onClick={save}>
            {pending ? "Salvando…" : changed.size ? `Salvar ${changed.size} ${changed.size === 1 ? "livro" : "livros"}` : "Escolha os livros"}
          </button>
        </div>
      )}
    </section>
  );
}

/** Os capítulos de um livro, para marcar um por um ou todos. */
function Chapters({ book, read, when: first }: { book: BibleBook; read: number[]; when: When }) {
  const [when, setWhen] = useState<When>(first);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const [shown, change] = useOptimistic(read, (all, { chapters, on }: { chapters: number[]; on: boolean }) =>
    on ? [...new Set([...all, ...chapters])] : all.filter((c) => !chapters.includes(c)),
  );
  const mark = (chapters: number[], on: boolean) =>
    start(async () => {
      change({ chapters, on });
      const result = await markChapters(book.id, chapters, on ? when : "nunca").catch(() => ({ error: "Não deu certo. Tente de novo." }));
      setError(result.error ?? "");
    });
  const all = Array.from({ length: book.chapters }, (_, i) => i + 1);
  const left = all.filter((c) => !shown.includes(c));
  return (
    <div className="chapters">
      <div className="chips wrap" role="group" aria-label="Quando você leu">
        <button type="button" aria-pressed={when === "hoje"} onClick={() => setWhen("hoje")}>
          Li hoje
        </button>
        <button type="button" aria-pressed={when === "antes"} onClick={() => setWhen("antes")}>
          Já tinha lido
        </button>
      </div>
      <p className="hint">{when === "hoje" ? "O capítulo conta como leitura de hoje, e a sua família e os seus amigos veem." : "O capítulo fica como lido, sem contar no dia de hoje. Os outros não recebem nada."}</p>
      <div className="chapter-grid" role="group" aria-label={`Capítulos de ${book.name}`}>
        {all.map((c) => (
          <button key={c} type="button" aria-pressed={shown.includes(c)} aria-label={`Capítulo ${c}`} onClick={() => mark([c], !shown.includes(c))}>
            {c}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {left.length > 0 ? (
        <button type="button" className="button quiet" onClick={() => mark(left, true)}>
          {left.length === book.chapters ? "Marcar o livro todo" : left.length === 1 ? "Marcar o que falta" : `Marcar os ${left.length} que faltam`}
        </button>
      ) : (
        <button type="button" className="button quiet" onClick={() => mark(all, false)}>
          Desmarcar o livro todo
        </button>
      )}
    </div>
  );
}
