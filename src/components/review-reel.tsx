import Link from "next/link";
import { Cover } from "./cover";

type Item = { id: string; title: string; author: string; coverUrl: string | null };

/** O que já li e ainda não avaliei. Tocar abre a avaliação. */
export function ReviewReel({ books }: { books: Item[] }) {
  if (!books.length) return null;
  return (
    <section className="reel">
      <Link href="/listas/ja-li?ver=avaliar">
        <h2>Aguardando avaliação</h2>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
      <ul>
        {books.slice(0, 20).map((b) => (
          <li key={b.id}>
            <Link href={`/livro/${b.id}/avaliar`} className="tile" aria-label={`Avaliar ${b.title}`}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span className="copies">avaliar</span>
              <span className="caption">{b.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
