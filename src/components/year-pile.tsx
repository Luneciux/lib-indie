import Link from "next/link";
import type { CSSProperties } from "react";
import { likeThing, thickness } from "@/lib/home-cards";
import type { Pile } from "@/lib/retro-books";

const TONES = ["coral", "sky", "yellow", "lilac", "leaf", "pink"];
const MOST = 8;
const hash = (text: string) => [...text].reduce((n, c) => (n * 31 + c.codePointAt(0)!) >>> 0, 7);

/** Os livros que li no ano, deitados um em cima do outro. O último que terminei fica no topo, e o mais grosso é o que tem mais páginas. */
export function YearPile({ pile }: { pile: Pile }) {
  const cm = pile.books.reduce((n, b) => n + thickness(b.pages), 0);
  const like = likeThing(cm);
  const top = pile.books.slice(-MOST).reverse();
  const under = pile.books.length - top.length;
  return (
    <section className="card year-pile">
      <Link href="/retrospectiva">
        <h2>Sua pilha de {pile.year}</h2>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
      <p>
        <b>{pile.books.length} livros</b> e {pile.guessed ? "umas " : ""}
        {pile.pages.toLocaleString("pt-BR")} páginas. Empilhados, dão uns {Math.round(cm)} cm{like && `, ${like}`}.
      </p>
      <ol>
        {top.map((b, i) => {
          const h = hash(b.id);
          return (
            <li key={b.id} style={{ "--tone": `var(--${TONES[(pile.books.length - i) % TONES.length]})`, "--h": `${Math.min(3.6, Math.max(1.9, b.pages / 130)).toFixed(2)}rem`, "--w": `${76 + (h % 19)}%`, "--x": `${(h >> 5) % 5 - 2}%` } as CSSProperties}>
              <Link href={`/livro/${b.id}`}>
                <b>{b.title}</b>
                <small>{b.author}</small>
              </Link>
            </li>
          );
        })}
      </ol>
      {under > 0 && <p className="hint">e mais {under} embaixo</p>}
    </section>
  );
}
