import Link from "next/link";
import type { getReadingNow } from "@/lib/reading";
import type { ShelfItem } from "@/lib/shelf-filter";
import { Cover } from "./cover";

type Props = { me: string; readers: Awaited<ReturnType<typeof getReadingNow>>; books: ShelfItem[] };

/** O que estou lendo, e depois o que a família está lendo. */
export function ReadingNow({ me, readers, books }: Props) {
  const rows = [...readers].sort((a, b) => Number(b.userId === me) - Number(a.userId === me)).flatMap((r) => {
    const book = books.find((b) => b.id === r.bookId);
    return book ? [{ ...r, book }] : [];
  });
  if (!rows.length) return null;
  return (
    <section className="reel">
      <Link href="/listas/estou-lendo">
        <h2>Lendo agora</h2>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
      <ul className="now">
        {rows.map(({ book, ...r }) => (
          <li key={`${r.userId}:${r.bookId}`}>
            <Link href={`/livro/${book.id}`} className={r.userId === me ? "card now-card me" : "card now-card"}>
              <Cover title={book.title} author={book.author} url={book.coverUrl} />
              <span>
                <small>{r.userId === me ? "Você está lendo" : `${r.name} está lendo`}</small>
                <b>{book.title}</b>
                <small>{book.author}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
