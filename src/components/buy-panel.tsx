import { stores } from "@/lib/suggestions";
import { Cover } from "./cover";
import { WishButton } from "./wish-button";

type Props = { book: { title: string; author: string; coverUrl: string | null; why?: string }; wanted?: boolean; onWish?: (on: boolean) => void };

/** Busca pronta nas lojas. */
export function StoreLinks({ book }: { book: { title: string; author: string } }) {
  return (
    <ul className="menu">
      {stores(book).map((s) => (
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
  );
}

/** Um livro que não está em casa: guardar para ler ou procurar nas lojas. */
export function BuyPanel({ book, wanted = false, onWish }: Props) {
  return (
    <>
      <div className="buy">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <p>
          {book.author}
          {book.why && <small>{book.why}</small>}
        </p>
      </div>
      <WishButton book={{ title: book.title, author: book.author, coverUrl: book.coverUrl }} on={wanted} onChange={onWish} />
      <StoreLinks book={book} />
    </>
  );
}
