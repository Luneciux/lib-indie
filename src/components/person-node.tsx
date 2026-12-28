import Link from "next/link";
import type { PersonBooks } from "@/lib/friends";
import type { ShelfBook } from "@/lib/library";
import { Avatar } from "./avatar";
import { Cover } from "./cover";
import { BooksOf } from "./person-books";
import { Sheet, type SheetItem } from "./sheet";

type Kind = "account" | "saved" | "outside";
export type Node = { key: string; name: string; initial?: string; image?: string | null; kind: Kind; /** Aparece embaixo do nome. */ tag?: string; note: string; items: SheetItem[]; books: ShelfBook[]; /** O que um amigo leu, quer ler e tem. */ reads?: PersonBooks };

/** Os livros que estão com a pessoa agora. */
function Holding({ books }: { books: ShelfBook[] }) {
  if (!books.length) return null;
  return (
    <ul className="rows">
      {books.map((b) => (
        <li key={b.id}>
          <Link href={`/livro/${b.id}`} className="row">
            <Cover title={b.title} author={b.author} url={b.coverUrl} />
            <span>
              <b>{b.title}</b>
              <small>está com a pessoa</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Uma ponta da árvore: tocar abre as opções da pessoa. */
export function PersonNode({ node }: { node: Node }) {
  const count = node.books.length;
  return (
    <Sheet
      title={node.name}
      triggerClass="node"
      trigger={
        <>
          <Avatar name={node.initial ?? node.name} image={node.image} tone={node.kind} />
          {count > 0 && <em aria-label={`, com ${count} ${count === 1 ? "livro" : "livros"}`}>{count}</em>}
          <span>{node.name}</span>
          {node.tag && <small>{node.tag}</small>}
        </>
      }
      items={node.items}
    >
      <p className="hint">{node.note}</p>
      <Holding books={node.books} />
      {node.reads && <BooksOf person={node.reads} />}
    </Sheet>
  );
}
