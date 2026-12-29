"use client";

import Link from "next/link";
import { useState } from "react";
import { Cover } from "./cover";
import { useCloseSheet } from "./sheet";

type Book = { id: string; title: string; author: string; coverUrl: string | null; reading: boolean };
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Escolhe de qual livro é a meta. Os que estou lendo vêm primeiro. */
export function GoalPicker({ books }: { books: Book[] }) {
  const close = useCloseSheet();
  const [query, setQuery] = useState("");
  const found = books.filter((b) => plain(`${b.title} ${b.author}`).includes(plain(query.trim()))).slice(0, 30);
  if (!books.length) return <p>Adicione um livro à estante para criar uma meta.</p>;
  return (
    <>
      <input className="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Título ou autor" aria-label="Procurar livro" />
      <ul className="rows">
        {found.map((b) => (
          <li key={b.id}>
            <Link href={`/leitura/meta/${b.id}`} className="row" onClick={() => close?.()}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <small>{b.reading ? "Você está lendo" : b.author}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="hint">Nenhum livro com esse nome na estante.</p>}
    </>
  );
}
