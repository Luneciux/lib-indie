import Link from "next/link";
import { formatScore } from "@/lib/review-score";
import type { ShelfItem } from "@/lib/shelf-filter";
import { Cover } from "./cover";
import { Lent } from "./lent";

const PRIVACY = {
  casa: { label: "só a casa vê", icon: "M4 11l8-7 8 7M6 9.5V20h12V9.5" },
  bloqueado: { label: "bloqueado", icon: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" },
  escondido: { label: "escondido da família", icon: "M4 4l16 16M9.5 5.4A10 10 0 0 1 12 5c5 0 8.5 4.5 9.5 7a13 13 0 0 1-2.5 3.7M6 7.5A13 13 0 0 0 2.5 12c1 2.5 4.5 7 9.5 7a9.5 9.5 0 0 0 4-.9" },
};

/** Um livro na estante: capa, com quem está e se está bloqueado ou escondido. */
export function BookTile({ book }: { book: ShelfItem & { copies?: number } }) {
  const privacy = book.privacy === "aberto" ? null : PRIVACY[book.privacy];
  const copies = book.copies ?? 1;
  const who = book.withMe ? "você" : book.withWhom;
  const label = [
    book.title,
    book.withWhom && `com ${who}${book.outside ? ", de fora da família" : ""}`,
    book.loan?.note || (book.late && "atrasado"),
    privacy?.label,
    copies > 1 && `${copies} exemplares`,
    book.score !== null && `nota ${formatScore(book.score)}`,
  ];
  return (
    <Link href={`/livro/${book.id}`} className={book.withWhom && !book.withMe ? "tile away" : "tile"} aria-label={label.filter(Boolean).join(", ")}>
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      {privacy && (
        <span className="lock" aria-hidden>
          <svg viewBox="0 0 24 24">
            <path d={privacy.icon} />
          </svg>
        </span>
      )}
      {book.score !== null && <span className="score">{formatScore(book.score)}</span>}
      {copies > 1 && <span className="copies">{copies} exemplares</span>}
      {book.withWhom && (
        <Lent name={book.withWhom} label={book.withMe ? "Com você" : undefined} image={book.loan?.image} account={book.loan?.account} note={book.loan?.note} spent={book.loan?.spent} late={book.late} />
      )}
      <span className="caption">{book.title}</span>
    </Link>
  );
}
