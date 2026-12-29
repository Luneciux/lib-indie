import Link from "next/link";
import type { Recommendation } from "@/lib/friends";
import { formatScore } from "@/lib/review-score";
import { Cover } from "./cover";
import { MoreList } from "./more-list";

/** Livros bem avaliados por amigos, que ainda não temos. */
export function Recommended({ books }: { books: Recommendation[] }) {
  if (!books.length) return null;
  return (
    <section className="reel">
      <Link href="/amigos">
        <h2>Recomendados por amigos</h2>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
      <MoreList label="Recomendados por amigos" step={12}>
        {books.map((b) => (
          <li key={b.id}>
            <Link href={`/amigos/${b.from.id}#${b.id}`} className="tile" aria-label={`${b.title}, nota ${formatScore(b.score!)}, de ${b.from.name}`}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span className="score">{formatScore(b.score!)}</span>
              <span className="caption">{b.title}</span>
              <small>{b.from.name}</small>
            </Link>
          </li>
        ))}
      </MoreList>
    </section>
  );
}
