"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listPdfs } from "@/lib/pdf-store";
import { Cover } from "./cover";

type Item = { id: string; title: string; author: string; coverUrl: string | null };

/** Livros com PDF neste aparelho, do último aberto para trás. */
export function ReadingRow({ books }: { books: Item[] }) {
  const [reading, setReading] = useState<(Item & { page: number; pages: number })[]>([]);

  useEffect(() => {
    listPdfs().then(
      (pdfs) =>
        setReading(
          pdfs
            .sort((a, b) => b.openedAt - a.openedAt)
            .flatMap(({ bookId, page, pages }) => {
              const book = books.find((b) => b.id === bookId);
              return book ? [{ ...book, page, pages }] : [];
            }),
        ),
      () => setReading([]),
    );
  }, [books]);

  if (!reading.length) return null;
  return (
    <section className="reel">
      <h2>Continuar lendo</h2>
      <ul>
        {reading.map((b) => (
          <li key={b.id}>
            <Link href={`/ler/${b.id}`} className="tile" aria-label={`${b.title}, página ${b.page} de ${b.pages}`}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <progress max={b.pages || 1} value={b.pages ? b.page : 0} />
              <span className="caption">{b.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
