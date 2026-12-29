import { eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { bookSet, bookSetItem } from "@/db/schema";
import { isLate } from "./dates";
import { getHousehold, getShelf } from "./library";
import { getLists } from "./lists";
import { reviewsOf } from "./reading";
import { average } from "./review-score";
import type { ShelfItem } from "./shelf-filter";
import { groupWorks } from "./title";

/** A estante pronta para as telas de início e busca. */
export async function getShelfItems(db: Db, userId: string) {
  const [books, { families, members, houses }, lists] = await Promise.all([
    getShelf(db, userId),
    getHousehold(db, userId),
    getLists(db, userId),
  ]);
  const ids = books.map((b) => b.id);
  const [reviews, sets] = await Promise.all([
    reviewsOf(db, ids, members.map((m) => m.id)),
    ids.length
      ? db
          .select({ bookId: bookSetItem.bookId, set: { id: bookSet.id, name: bookSet.name, kind: bookSet.kind, position: bookSetItem.position } })
          .from(bookSetItem)
          .innerJoin(bookSet, eq(bookSet.id, bookSetItem.setId))
          .where(inArray(bookSetItem.bookId, ids))
      : [],
  ]);
  const setOf = new Map(sets.map((s) => [s.bookId, s.set]));
  // A nota é da obra: vale para todos os exemplares.
  const scores = new Map(
    groupWorks(books).flatMap((copies) => {
      const score = average(reviews.filter((r) => copies.some((c) => c.id === r.bookId)).map((r) => r.score));
      return copies.map((c) => [c.id, score] as const);
    }),
  );
  const homes = new Map(members.map((m) => [m.id, m.houseId]));
  const joint = new Set(houses.filter((h) => h.jointBooks).map((h) => h.id));
  const items: ShelfItem[] = books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    coverUrl: b.coverUrl,
    genre: b.genre,
    themes: b.themes,
    privacy: b.houseOnly && b.privacy !== "escondido" ? "casa" : b.privacy,
    // Livro da casa conta como de todos que moram nela.
    ownerId: joint.has(homes.get(b.ownerId) ?? "") && b.privacy !== "escondido" ? homes.get(b.ownerId)! : b.ownerId,
    isMine: b.isMine,
    houseId: homes.get(b.ownerId) ?? null,
    addedAt: b.createdAt.getTime(),
    withWhom: b.loan?.borrowerName ?? null,
    withMe: b.loan?.borrowerId === userId,
    outside: b.loan?.outside ?? false,
    late: isLate(b.loan?.dueOn ?? null),
    lists: lists.filter((l) => l.bookIds.includes(b.id)).map((l) => l.id),
    score: scores.get(b.id) ?? null,
    set: setOf.get(b.id) ?? null,
  }));
  return { items, families, members, houses, lists };
}
