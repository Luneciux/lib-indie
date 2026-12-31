import Link from "next/link";
import { relatedTo, type Related } from "@/lib/bible-related";
import { Cover } from "./cover";

/** Livros da estante que falam do que a pessoa está lendo na Bíblia. */
export const RelatedShelf = ({ about, books, chapters }: { about: string; books: Related[] | undefined; /** Os capítulos que a pessoa está lendo. */ chapters: number[] }) => {
  const shown = relatedTo(books, chapters);
  return shown.length ? (
    <section className="related-shelf">
      <h3>Na estante, sobre {about}</h3>
      <ul>
        {shown.map((b) => (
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
};
