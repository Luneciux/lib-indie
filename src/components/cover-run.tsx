"use client";

import Link from "next/link";
import { useState } from "react";
import { CoverPicker } from "./cover-picker";

type Item = { id: string; title: string; author: string };

/** Um livro sem capa por vez. Escolher a capa já passa para o próximo. */
export function CoverRun({ books }: { books: Item[] }) {
  // A lista muda quando uma capa é guardada: a ordem que vale é a do começo.
  const [queue] = useState(books);
  const [from, setFrom] = useState(0);
  const [done, setDone] = useState(0);
  // Um livro pode ganhar capa por outro caminho, como o das várias fotos.
  const index = queue.findIndex((q, i) => i >= from && books.some((b) => b.id === q.id));
  const book = queue[index];

  if (!book)
    return (
      <section className="card">
        <h2>{done === 0 ? "Fim da lista" : done === 1 ? "1 capa nova" : `${done} capas novas`}</h2>
        {done < queue.length && <p>Os livros que você pulou continuam na lista.</p>}
        <Link href="/" className="button main">
          Ver a estante
        </Link>
      </section>
    );
  return (
    <section key={book.id} className="card">
      <p className="hint">
        {index + 1} de {queue.length}
      </p>
      <h2>{book.title}</h2>
      {book.author && <p>{book.author}</p>}
      <CoverPicker
        bookId={book.id}
        title={book.title}
        author={book.author}
        current={null}
        onDone={() => {
          setDone(done + 1);
          setFrom(index + 1);
        }}
      />
      <button className="button quiet" onClick={() => setFrom(index + 1)}>
        Pular este livro
      </button>
    </section>
  );
}
