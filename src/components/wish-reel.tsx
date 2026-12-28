import Link from "next/link";
import { WishTile, type Wished } from "./wish-tile";

/** A minha lista do que quero ler. */
export function WishReel({ books }: { books: Wished[] }) {
  if (!books.length) return null;
  return (
    <section className="reel">
      <Link href="/listas/quero-ler">
        <h2>Quero ler</h2>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
      <ul>
        {books.slice(0, 20).map((b) => (
          <li key={b.key}>
            <WishTile book={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}
