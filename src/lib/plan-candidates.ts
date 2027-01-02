import { and, eq, isNotNull } from "drizzle-orm";
import type { Candidate } from "@/components/book-chooser";
import type { Db } from "@/db";
import { roadmap, roadmapBook } from "@/db/schema";
import { getMarks } from "./book-taste";
import { bookInfo } from "./book-info";
import { pagesKey, searchPages, storedPages, type Pages } from "./book-pages";
import { getShelf } from "./library";
import { getMyReads, getReadShelf } from "./reading";
import { getShelfItems } from "./shelf-items";
import { nextReads } from "./suggestions";
import { getTaste } from "./taste";
import { groupWorks, sameWork } from "./title";
import { getWishList } from "./wishes";

/** Quantos lugares um livro fora do tamanho preferido perde na fila. */
const SIZE_WAIT = 15;

/** O que pode entrar em um plano, do que a pessoa mais quer ler para o fim: Quero ler, o que combina com ela, o resto e o que já leu. */
export async function getCandidates(db: Db, userId: string): Promise<Candidate[]> {
  const [shelf, wishes, { items, houses, members }, reads, works, taste, marks, corrected] = await Promise.all([
    getReadShelf(db, userId),
    getWishList(db, userId),
    getShelfItems(db, userId),
    getMyReads(db, userId),
    worksOf(db, userId),
    getTaste(db, userId),
    getMarks(db, userId),
    db
      .select({ title: roadmapBook.title, author: roadmapBook.author, pages: roadmapBook.pages })
      .from(roadmapBook)
      .innerJoin(roadmap, eq(roadmap.id, roadmapBook.roadmapId))
      .where(and(eq(roadmap.userId, userId), eq(roadmapBook.pagesFrom, "minha"), isNotNull(roadmapBook.pages))),
  ]);
  const known = await storedPages(db, [...works.values()]);
  /** O que a pessoa corrigiu em um plano vale mais que os catálogos. */
  const pagesOf = (key: string, work: { title: string; author: string }): Pages | null | undefined => {
    const own = corrected.find((c) => sameWork(c, work));
    if (own) return { count: own.pages!, exact: true };
    const found = works.get(key);
    return found && known.get(pagesKey(found));
  };
  const myHouse = members.find((m) => m.id === userId)?.houseId ?? null;
  /** A minha casa, se houver um exemplar nela. Senão, a primeira que tem o livro. */
  const homeOf = (copies: { houseId: string | null }[]) => {
    const id = copies.some((c) => c.houseId === myHouse) ? myHouse : (copies.find((c) => c.houseId)?.houseId ?? null);
    const home = houses.find((h) => h.id === id);
    return home ? { id: home.id, name: home.name, mine: home.id === myHouse } : null;
  };
  // As minhas leituras, as minhas notas e o perfil de leitor.
  const suggested = nextReads(items, reads, taste, marks);
  const own = shelf.map((b): Candidate & { rank: number } => {
    const copies = items.filter((i) => sameWork(i, b));
    const set = copies.find((c) => c.set && c.set.kind !== "colecao")?.set;
    const wish = wishes.findIndex((w) => sameWork(w, b));
    const place = suggested.findIndex((s) => sameWork(s, b));
    const pages = pagesOf(b.id, b);
    // De quem prefere curtos, os grandes esperam um pouco. E o contrário.
    const far = place >= 0 && pages && (taste?.size === "curtos" ? pages.count > 350 : taste?.size === "longos" && pages.count < 200) ? SIZE_WAIT : 0;
    return {
      key: b.id,
      title: b.title,
      author: b.author,
      coverUrl: b.coverUrl,
      bookId: b.id,
      read: b.read && !b.reading,
      wanted: wish >= 0,
      house: homeOf(copies),
      pages,
      why: place >= 0 && suggested[place]!.fits ? suggested[place]!.why : null,
      series: set ? { id: set.id, position: set.position } : null,
      rank: b.reading ? -1 : (wish >= 0 ? 0 : 1000) + (place >= 0 ? place + far : wish >= 0 ? 500 + wish : 1e6),
    };
  });
  const outside = wishes.flatMap((w, i) =>
    shelf.some((b) => sameWork(b, w))
      ? []
      : [{ key: wishKey(w), title: w.title, author: w.author, coverUrl: w.coverUrl, bookId: null, read: false, wanted: true, house: null, pages: pagesOf(wishKey(w), w), why: null, series: null, rank: 5000 + i }],
  );
  return [...own, ...outside].sort((a, b) => a.rank - b.rank).map(({ rank: _, ...b }) => b);
}

const wishKey = (wish: { key: string }) => `quero:${wish.key}`;

/** Cada livro que pode entrar no plano, com o ISBN do exemplar mais perto da pessoa. */
async function worksOf(db: Db, userId: string) {
  const [shelf, wishes] = await Promise.all([getShelf(db, userId), getWishList(db, userId)]);
  return new Map<string, { title: string; author: string; isbn: string | null }>([
    ...groupWorks(shelf).map((copies) => {
      const { id, title, author } = copies[0]!;
      return [id, { title, author, isbn: (copies.find((c) => c.isMine && c.isbn) ?? copies.find((c) => c.isbn))?.isbn ?? null }] as const;
    }),
    ...wishes.map((w) => [wishKey(w), { title: w.title, author: w.author, isbn: null }] as const),
  ]);
}

/** Um pedido da tela traz poucos livros, para responder logo. */
export const PAGES_PER_RUN = 8;

/** Procura as páginas destes livros. Só vale o que a pessoa pode ver. */
export async function findPages(db: Db, userId: string, keys: string[], info: typeof bookInfo = bookInfo): Promise<Record<string, Pages | null>> {
  const works = await worksOf(db, userId);
  const asked = [...new Set(keys)].slice(0, PAGES_PER_RUN).flatMap((key) => {
    const work = works.get(key);
    return work ? [{ key, work }] : [];
  });
  const found = await searchPages(db, asked.map((a) => a.work), info);
  return Object.fromEntries(asked.map(({ key, work }) => [key, found.get(pagesKey(work)) ?? null]));
}
