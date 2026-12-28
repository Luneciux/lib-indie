"use client";

import { useEffect, useState } from "react";
import { stores, type ToBuy } from "@/lib/suggestions";
import { Cover } from "./cover";
import { Sheet } from "./sheet";

/** Sugestões de compra, com busca pronta nas lojas. */
export function BuyReel() {
  const [books, setBooks] = useState<ToBuy[] | null>(null);
  useEffect(() => {
    fetch("/api/sugestoes")
      .then((response) => response.json())
      .then((data: { books: ToBuy[] }) => setBooks(data.books))
      .catch(() => setBooks([]));
  }, []);
  if (books?.length === 0) return null;
  return (
    <section className="reel" aria-busy={!books}>
      <h2>Para comprar</h2>
      <ul>
        {books
          ? books.map((b) => (
              <li key={`${b.title}|${b.author}`}>
                <Sheet
                  title={b.title}
                  triggerClass="tile"
                  triggerLabel={`${b.title}, ${b.author}. ${b.why}`}
                  trigger={
                    <>
                      <Cover title={b.title} author={b.author} url={b.coverUrl} />
                      <span className="caption">{b.title}</span>
                      <small>{b.why}</small>
                    </>
                  }
                >
                  <div className="buy">
                    <Cover title={b.title} author={b.author} url={b.coverUrl} />
                    <p>
                      {b.author}
                      <small>{b.why}</small>
                    </p>
                  </div>
                  <ul className="menu">
                    {stores(b).map((s) => (
                      <li key={s.name}>
                        <a href={s.url} target="_blank" rel="noreferrer">
                          <span>
                            {s.name}
                            <small>{s.hint}</small>
                          </span>
                          <svg viewBox="0 0 24 24" aria-hidden>
                            <path d="M9 5l7 7-7 7" />
                          </svg>
                        </a>
                      </li>
                    ))}
                  </ul>
                </Sheet>
              </li>
            ))
          : [0, 1, 2, 3, 4].map((i) => (
              <li key={i} aria-hidden>
                <span className="ghost" />
              </li>
            ))}
      </ul>
    </section>
  );
}
