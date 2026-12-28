import { stores } from "@/lib/suggestions";
import { Cover } from "./cover";
import { WishButton } from "./wish-button";

type Props = { book: { title: string; author: string; coverUrl: string | null; why?: string }; wanted?: boolean };

/** Um livro que não está em casa: guardar para ler ou procurar nas lojas. */
export function BuyPanel({ book, wanted = false }: Props) {
  return (
    <>
      <div className="buy">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <p>
          {book.author}
          {book.why && <small>{book.why}</small>}
        </p>
      </div>
      <WishButton book={{ title: book.title, author: book.author, coverUrl: book.coverUrl }} on={wanted} />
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
    </>
  );
}
