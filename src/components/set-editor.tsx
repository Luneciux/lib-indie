"use client";

import { useState, useTransition } from "react";
import { removeBookSet, saveBookSet } from "@/app/actions";
import type { SetKind } from "@/lib/book-sets";
import { sameAuthor, titleKey } from "@/lib/title";
import { Cover } from "./cover";
import { useCloseSheet } from "./sheet";

type Item = { id: string; title: string; author: string; coverUrl: string | null };
type Props = {
  book: Item;
  set: { name: string; kind: SetKind; books: Item[] } | null;
  /** Os livros da casa, um por obra, sem este. */
  others: Item[];
};

const KINDS = [
  { value: "serie", label: "Continuações", name: "Nome da série", example: "O Senhor dos Anéis" },
  { value: "box", label: "Box", name: "Nome do box", example: "Box Machado de Assis" },
  { value: "colecao", label: "Coleção", name: "Nome da coleção", example: "Coleção Vaga-Lume" },
] as const;
const MOST = 30;

/** Junta livros de um box, de uma coleção ou de uma série, na ordem. */
export function SetEditor({ book, set, others }: Props) {
  const [kind, setKind] = useState<SetKind>(set?.kind ?? "serie");
  const [name, setName] = useState(set?.name ?? "");
  const [chosen, setChosen] = useState<Item[]>(set?.books.length ? set.books : [book]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const close = useCloseSheet();

  const words = KINDS.find((k) => k.value === kind)!;
  const wanted = titleKey(query);
  const kin = (b: Item) => Number(Boolean(b.author && book.author) && sameAuthor(b.author, book.author));
  // Os do mesmo autor vêm primeiro: quase sempre a continuação está entre eles.
  const found = others
    .filter((b) => !chosen.some((c) => c.id === b.id) && titleKey(b.title + b.author).includes(wanted))
    .sort((a, b) => kin(b) - kin(a));

  const swap = (i: number, j: number) => {
    const next = [...chosen];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setChosen(next);
  };
  const run = (work: () => Promise<{ error?: string }>) =>
    start(async () => {
      const result = await work();
      if (result.error) setError(result.error);
      else close?.();
    });

  return (
    <div className="set-editor">
      <div className="chips wrap" role="group" aria-label="O que eles são">
        {KINDS.map((k) => (
          <button key={k.value} type="button" aria-pressed={k.value === kind} onClick={() => setKind(k.value)}>
            {k.label}
          </button>
        ))}
      </div>
      <label>
        {words.name}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" placeholder={words.example} />
      </label>
      <ol>
        {chosen.map((b, i) => (
          <li key={b.id}>
            <Cover title={b.title} author={b.author} url={b.coverUrl} />
            <span>
              <small>{i + 1}º</small>
              <b>{b.title}</b>
            </span>
            <button type="button" className="round" aria-label={`Subir ${b.title}`} disabled={i === 0} onClick={() => swap(i, i - 1)}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M6 15l6-6 6 6" />
              </svg>
            </button>
            <button type="button" className="round" aria-label={`Descer ${b.title}`} disabled={i === chosen.length - 1} onClick={() => swap(i, i + 1)}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button type="button" className="round" aria-label={`Tirar ${b.title}`} onClick={() => setChosen(chosen.filter((c) => c.id !== b.id))}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </li>
        ))}
      </ol>
      <input className="search" type="search" placeholder="Buscar os outros livros" aria-label="Buscar os outros livros" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>
        {found.slice(0, MOST).map((b) => (
          <li key={b.id}>
            <button type="button" className="pick" onClick={() => setChosen([...chosen, b])}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <small>{b.author}</small>
              </span>
              <u>Juntar</u>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="empty">{wanted ? "Nenhum livro com esse nome na sua casa." : "Não tem outro livro para juntar."}</p>}
      {found.length > MOST && <p className="hint">Tem mais {found.length - MOST}. Busque pelo nome.</p>}
      <div className="save">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className="button main"
          disabled={pending || chosen.length < 2 || !name.trim()}
          onClick={() => run(() => saveBookSet(book.id, { name, kind, bookIds: chosen.map((b) => b.id) }))}
        >
          {pending ? "Salvando…" : chosen.length < 2 ? "Junte pelo menos dois" : `Salvar ${chosen.length} livros`}
        </button>
        {set && (
          <button type="button" className="button quiet" disabled={pending} onClick={() => run(() => removeBookSet(book.id))}>
            Separar os livros
          </button>
        )}
      </div>
    </div>
  );
}
