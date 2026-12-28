import Link from "next/link";
import type { NextRead } from "@/lib/suggestions";
import { Cover } from "./cover";

/** O que já está em casa e combina com o que gostei. */
export function NextReads({ books }: { books: NextRead[] }) {
  if (!books.length) return null;
  return (
    <section className="reel">
      <h2>Para ler agora</h2>
      <ul className="now">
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
      </ul>
      <Link href="/listas/ja-li?ver=falta" className="more">
        Já leu algum? Marque vários de uma vez
      </Link>
    </section>
  );
}
