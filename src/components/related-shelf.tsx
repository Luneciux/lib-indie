import Link from "next/link";
import type { Related } from "@/lib/bible-shelf";
import { Cover } from "./cover";

/** Livros da estante que falam do que a pessoa está lendo na Bíblia. */
export const RelatedShelf = ({ about, books }: { about: string; books: Related[] | undefined }) =>
  books?.length ? (
    <section className="related-shelf">
      <h3>Na estante, sobre {about}</h3>
      <ul>
        {books.map((b) => (
          <li key={b.id}>
            <Link href={`/livro/${b.id}`}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <b>{b.title}</b>
              <small>{b.owner ? `De ${b.owner}` : "Seu"}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ) : null;
