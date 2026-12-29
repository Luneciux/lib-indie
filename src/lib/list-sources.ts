import type { Db } from "@/db";
import { getLists } from "./lists";
import { getReadShelf, readingOf } from "./reading";
import { titleKey, sameWork } from "./title";
import { getWishList } from "./wishes";

type Work = { id: string; title: string; author: string };
export type Source = { id: string; name: string; bookIds: string[] };

/** De quais das minhas listas estes livros são, para filtrar por elas. Vale a obra, em qualquer exemplar. Lista sem nenhum deles não entra. */
export async function getSources(db: Db, userId: string, books: Work[], except: string): Promise<Source[]> {
  const [own, wishes, shelf] = await Promise.all([getLists(db, userId), getWishList(db, userId), getReadShelf(db, userId)]);
  const all = [
    { id: "quero-ler", name: "Quero ler", books: wishes },
    { id: "estou-lendo", name: "Estou lendo", books: readingOf(shelf) },
    { id: "ja-li", name: "Já li", books: shelf.filter((b) => b.read) },
    ...own,
  ];
  const byTitle = new Map<string, Work[]>();
  for (const b of books) byTitle.set(titleKey(b.title), [...(byTitle.get(titleKey(b.title)) ?? []), b]);
  return all.flatMap((l) => {
    if (l.id === except) return [];
    const bookIds = [...new Set(l.books.flatMap((x) => (byTitle.get(titleKey(x.title)) ?? []).filter((b) => sameWork(b, x)).map((b) => b.id)))];
    return bookIds.length ? [{ id: l.id, name: l.name, bookIds }] : [];
  });
}
