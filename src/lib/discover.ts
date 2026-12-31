import { findNear } from "./owned";
import { groupWorks, sameAuthor, sameWork } from "./title";

type Work = { title: string; author: string };
export type ShelfWork = Work & { id: string; /** Já li. */ read: boolean };

/** Onde este livro está na estante. Um título só parecido, do mesmo autor, a pessoa confere. */
export function placeOf(book: Work, shelf: ShelfWork[]): (ShelfWork & { exact: boolean }) | null {
  const same = shelf.find((b) => sameWork(b, book));
  if (same) return { ...same, exact: true };
  const near = book.author ? findNear(book, shelf.filter((b) => b.author && sameAuthor(b.author, book.author))) : undefined;
  return near ? { ...near, exact: false } : null;
}

/** O catálogo repete a obra a cada edição: fica uma, de preferência com capa. */
export const uniqueWorks = <T extends Work & { coverUrl: string | null }>(books: T[]): T[] => groupWorks(books).map((same) => same.find((b) => b.coverUrl) ?? same[0]!);
