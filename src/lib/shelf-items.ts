import type { Db } from "@/db";
import { isLate } from "./dates";
import { getHousehold, getShelf } from "./library";
import { getLists } from "./lists";
import type { ShelfItem } from "./shelf-filter";

/** A estante pronta para as telas de início e busca. */
export async function getShelfItems(db: Db, userId: string) {
  const [books, { families, members, houses }, lists] = await Promise.all([
    getShelf(db, userId),
    getHousehold(db, userId),
    getLists(db, userId),
  ]);
  const homes = new Map(members.map((m) => [m.id, m.houseId]));
  const items: ShelfItem[] = books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    coverUrl: b.coverUrl,
    genre: b.genre,
    themes: b.themes,
    privacy: b.privacy,
    ownerId: b.ownerId,
    houseId: homes.get(b.ownerId) ?? null,
    addedAt: b.createdAt.getTime(),
    withWhom: b.loan?.borrowerName ?? null,
    outside: b.loan?.outside ?? false,
    late: isLate(b.loan?.dueOn ?? null),
    lists: lists.filter((l) => l.books.some((x) => x.id === b.id)).map((l) => l.id),
  }));
  return { items, families, members, houses, lists };
}
