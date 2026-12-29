import Link from "next/link";
import type { PersonBook, PersonBooks } from "@/lib/friends";
import { formatScore } from "@/lib/review-score";
import { Cover } from "./cover";

export const KINDS = [
  { key: "read", label: "Leu", icon: "M5 12.5l4.5 4.5L19 7.5" },
  { key: "wants", label: "Quer ler", icon: "M7 4h10v16l-5-4-5 4z" },
  { key: "has", label: "Tem", icon: "M4 11l8-7 8 7M6 9.5V20h12V9.5" },
] as const;

/** Um livro de alguém, com a nota da pessoa. */
export function BookOf({ book, mine }: { book: PersonBook; mine: boolean }) {
  const inside = (
    <>
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      {book.score !== null && <span className="score">{formatScore(book.score)}</span>}
      {book.reading ? <span className="copies">lendo agora</span> : !mine && book.owned && <span className="copies">vocês têm</span>}
      <span className="caption">{book.title}</span>
    </>
  );
  return book.href ? (
    <Link href={book.href} className="tile">
      {inside}
    </Link>
  ) : (
    <span className="tile">{inside}</span>
  );
}

/** O que a pessoa leu, quer ler e tem. */
export function BooksOf({ person, mine = false }: { person: PersonBooks; mine?: boolean }) {
  return (
    <div className="person-sheet">
      {KINDS.map(({ key, label }) => (
        <section key={key} className="reel">
          <h2>{label}</h2>
          {person[key].length === 0 ? (
            <p className="hint">Nada por aqui ainda.</p>
          ) : (
            <ul>
              {person[key].map((b) => (
                <li key={b.key}>
                  <BookOf book={b} mine={mine} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
