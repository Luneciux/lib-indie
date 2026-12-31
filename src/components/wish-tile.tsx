import Link from "next/link";
import type { WishPlace } from "@/lib/wishes";
import { BuyPanel } from "./buy-panel";
import { Cover } from "./cover";
import { Sheet } from "./sheet";

export type Wished = { key: string; title: string; author: string; coverUrl: string | null; /** Página do livro, quando ele está na nossa estante. */ href?: string; place: WishPlace };

const PLACES: Record<WishPlace, string> = { casa: "tenho", familia: "com a família", fora: "não tenho" };

/** Um livro que quero ler. Se está na estante, abre a página dele. Se não, as lojas. */
export function WishTile({ book }: { book: Wished }) {
  const content = (
    <>
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      <span className={`copies ${book.place}`}>{PLACES[book.place]}</span>
      <span className="caption">{book.title}</span>
    </>
  );
  return book.href ? (
    <Link href={book.href} className="tile">
      {content}
    </Link>
  ) : (
    <Sheet title={book.title} triggerClass="tile" triggerLabel={book.title} trigger={content}>
      <BuyPanel book={book} wanted />
    </Sheet>
  );
}
