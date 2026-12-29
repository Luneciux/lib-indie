import Link from "next/link";
import type { NextRead } from "@/lib/suggestions";
import { Cover } from "./cover";
import { MoreList } from "./more-list";

/** O que já está nas casas da família e combina com o que gostamos. */
export function NextReads({ books }: { books: NextRead[] }) {
  if (!books.length) return null;
  return (
    <section className="reel">
      <h2>Para ler agora</h2>
      <MoreList label="Para ler agora" step={8} className="now">
        {books.map((b) => (
          <li key={b.id}>
            <Link href={`/livro/${b.id}`} className="card now-card">
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <small>{b.author}</small>
                <small className="why">{b.why}</small>
              </span>
            </Link>
          </li>
        ))}
      </MoreList>
      <Link href="/listas/ja-li?ver=falta" className="more">
        Já leu algum? Marque vários de uma vez
      </Link>
    </section>
  );
}
