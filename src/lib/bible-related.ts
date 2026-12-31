// Separado de bible-shelf.ts para a lista de obras não ir junto para o celular.
import type { Link } from "./bible-links";

export type Related = { id: string; title: string; author: string; coverUrl: string | null; owner: string | null } & Pick<Link, "chapters" | "direct">;

const SHOWN = 6;

/** Os que servem para estes capítulos: primeiro os que falam deles, depois os do livro todo, e os meus antes. O que só toca em outro capítulo fica de fora. */
export function relatedTo(books: Related[] | undefined, reading: number[]): Related[] {
  const best = new Map<string, { book: Related; rank: number }>();
  for (const book of books ?? []) {
    const hit = book.chapters?.some(([from, to]) => reading.some((c) => c >= from && c <= to));
    if (book.chapters && !hit && !book.direct) continue;
    const rank = (hit ? 0 : book.chapters ? 8 : 4) + (book.direct ? 0 : 2) + (book.owner === null ? 0 : 1);
    if (rank < (best.get(book.id)?.rank ?? Infinity)) best.set(book.id, { book, rank });
  }
  return [...best.values()].sort((a, b) => a.rank - b.rank).slice(0, SHOWN).map((x) => x.book);
}
