import type { Db } from "@/db";
import type { friendsOfMine } from "./family-links";
import { getShelf } from "./library";
import { reviewsOf } from "./reading";
import { average } from "./review-score";
import { groupWorks, sameWork } from "./title";

type Group = Awaited<ReturnType<typeof friendsOfMine>>[number];

/** A estante de um amigo ou família amiga, com um cartão por obra e a nota deles, dos melhores para os sem nota. */
export async function friendShelf(db: Db, userId: string, group: Group) {
  const [reviews, mine] = await Promise.all([reviewsOf(db, group.books.map((b) => b.id), group.members), getShelf(db, userId)]);
  return groupWorks(group.books)
    .map((copies) => {
      const opinions = reviews.filter((r) => copies.some((c) => c.id === r.bookId));
      return {
        ...(copies.find((c) => c.coverUrl) ?? copies[0]!),
        lent: copies.every((c) => c.lent),
        reviews: opinions,
        score: average(opinions.map((r) => r.score)),
        owned: mine.some((b) => sameWork(b, copies[0]!)),
      };
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.title.localeCompare(b.title, "pt-BR"));
}

export type FriendBook = Awaited<ReturnType<typeof friendShelf>>[number];
export type Recommendation = FriendBook & { from: { kind: Group["kind"]; id: string; name: string } };

/** O que os amigos deram nota 7 ou mais e ainda não temos. */
export async function recommendations(db: Db, userId: string, groups: Group[]): Promise<Recommendation[]> {
  const shelves = await Promise.all(
    groups.map(async (g) => (await friendShelf(db, userId, g)).map((b) => ({ ...b, from: { kind: g.kind, id: g.id, name: g.name } }))),
  );
  const good = shelves.flat().filter((b) => !b.owned && (b.score ?? 0) >= 70);
  // A mesma pessoa pode ser amiga e estar em uma família amiga: a obra aparece uma vez.
  return groupWorks(good.sort((a, b) => b.score! - a.score!)).map((same) => same[0]!);
}
