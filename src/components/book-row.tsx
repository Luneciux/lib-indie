import Link from "next/link";
import { groupCopies, type ShelfItem } from "@/lib/shelf-filter";
import { BookTile } from "./book-tile";

/** Uma fileira que rola para o lado. */
export function BookRow({ title, href, books }: { title: string; href: string; books: ShelfItem[] }) {
  if (!books.length) return null;
  return (
    <section className="reel">
      <Link href={href}>
        <h2>{title}</h2>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
      <ul>
        {groupCopies(books).slice(0, 20).map((b) => (
          <li key={b.id}>
            <BookTile book={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}
