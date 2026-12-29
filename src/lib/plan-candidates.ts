import type { Candidate } from "@/components/book-chooser";
import type { Db } from "@/db";
import { getMyReads, getReadShelf } from "./reading";
import { getShelfItems } from "./shelf-items";
import { nextReads } from "./suggestions";
import { sameWork } from "./title";
import { getWishList } from "./wishes";

/** O que pode entrar em um plano, do que a pessoa mais quer ler para o fim: Quero ler, o que combina com ela, o resto e o que já leu. */
export async function getCandidates(db: Db, userId: string): Promise<Candidate[]> {
  const [shelf, wishes, { items }, reads] = await Promise.all([getReadShelf(db, userId), getWishList(db, userId), getShelfItems(db, userId), getMyReads(db, userId)]);
  const suggested = nextReads(items, reads);
  const own = shelf.map((b): Candidate & { rank: number } => {
    const copies = items.filter((i) => sameWork(i, b));
    const set = copies.find((c) => c.set && c.set.kind !== "colecao")?.set;
    const wish = wishes.findIndex((w) => sameWork(w, b));
    const place = suggested.findIndex((s) => sameWork(s, b));
    return {
      key: b.id,
      title: b.title,
      author: b.author,
      coverUrl: b.coverUrl,
      bookId: b.id,
      read: b.read && !b.reading,
      wanted: wish >= 0,
      series: set ? { id: set.id, position: set.position } : null,
      rank: b.reading ? -1 : wish >= 0 ? wish : place >= 0 ? 1000 + place : 1e6,
    };
  });
  const outside = wishes.flatMap((w, i) =>
    shelf.some((b) => sameWork(b, w)) ? [] : [{ key: `quero:${w.key}`, title: w.title, author: w.author, coverUrl: w.coverUrl, bookId: null, read: false, wanted: true, series: null, rank: 5000 + i }],
  );
  return [...own, ...outside].sort((a, b) => a.rank - b.rank).map(({ rank: _, ...b }) => b);
}
