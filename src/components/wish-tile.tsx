import Link from "next/link";
import type { WishPlace } from "@/lib/wishes";
import { BuyPanel } from "./buy-panel";
import { Cover } from "./cover";
import { Sheet } from "./sheet";

export type Wished = { key: string; title: string; author: string; coverUrl: string | null; /** Página do livro, quando ele está na nossa estante. */ href?: string; place: WishPlace };

/** A etiqueta na capa: o que ela diz e o desenho da bolinha. */
const PLACES: Record<WishPlace, { label: string; icon: string }> = {
  casa: { label: "Tenho", icon: "M6 12.5l4 4 8-9" },
  familia: { label: "Família", icon: "M4.5 11.5L12 5l7.5 6.5M7 10v9h10v-9" },
  fora: { label: "Não tenho", icon: "M12 6v12M6 12h12" },
};

export function PlaceTag({ place }: { place: WishPlace }) {
  return (
    <span className={`own-tag ${place}`}>
      <i>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d={PLACES[place].icon} />
        </svg>
      </i>
      {PLACES[place].label}
    </span>
  );
}

/** Um livro que quero ler. Se está na estante, abre a página dele. Se não, as lojas. */
export function WishTile({ book }: { book: Wished }) {
  const content = (
    <>
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      <PlaceTag place={book.place} />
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
