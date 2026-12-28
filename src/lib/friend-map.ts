import { desc, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { reading, review, user } from "@/db/schema";
import { friendsOfMine, getLinkedFamilies } from "./family-links";
import { getFamilies, getShelf } from "./library";
import { groupWorks, titleKey } from "./title";
import { getWishes } from "./wishes";

// O mapa mostra a minha família no meio e as amigas em volta, com o que cada pessoa leu, quer ler e tem.
// De família amiga e de amigo, só entram livros que eu já posso ver na estante deles.

export type MapBook = { key: string; title: string; author: string; coverUrl: string | null; href: string | null; score: number | null; reading: boolean; /** Já temos na nossa estante. */ owned: boolean };
export type MapPerson = { id: string; name: string; image: string | null; read: MapBook[]; wants: MapBook[]; has: MapBook[] };
export type Planet = { kind: "minha" | "familia" | "amigo"; id: string; name: string; city: string; people: MapPerson[] };

type Shelf = { id: string; title: string; author: string; coverUrl: string | null; ownerId: string }[];
const MOST = 40;

/** A família do meio é a pedida, ou a primeira que tem família amiga. */
export async function getFriendMap(db: Db, userId: string, familyId?: string) {
  const [families, linked, groups, shelf] = await Promise.all([
    getFamilies(db, userId),
    getLinkedFamilies(db, userId),
    friendsOfMine(db, userId),
    getShelf(db, userId),
  ]);
  const linkedTo = (id: string) => linked.filter((l) => l.through.some((t) => t.id === id));
  const mine = families.find((f) => f.id === familyId) ?? families.find((f) => linkedTo(f.id).length) ?? families[0] ?? null;
  const around = groups.filter((g) => g.kind === "amigo" || (mine && linkedTo(mine.id).some((l) => l.id === g.id)));

  const sharing = mine ? mine.members.filter((m) => m.sharesBooks || m.id === userId).map((m) => m.id) : [userId];
  const planets: { base: Omit<Planet, "people">; members: string[]; books: Shelf; href: (id: string) => string }[] = [
    {
      base: { kind: "minha", id: mine?.id ?? "eu", name: mine?.name ?? "Você", city: mine?.city ?? "" },
      members: mine?.members.map((m) => m.id) ?? [userId],
      books: shelf.filter((b) => sharing.includes(b.ownerId)),
      href: (id) => `/livro/${id}`,
    },
    ...around.map((g) => ({
      base: { kind: g.kind, id: g.id, name: g.name, city: g.city },
      members: g.members,
      books: g.books,
      href: (id: string) => `/amigos/${g.id}#${id}`,
    })),
  ];

  const ids = [...new Set(planets.flatMap((p) => p.members))];
  const [accounts, reviews, readings, wishes] = await Promise.all([
    db.select({ id: user.id, name: user.name, image: user.image }).from(user).where(inArray(user.id, ids)).orderBy(user.name),
    db.select({ userId: review.userId, bookId: review.bookId, score: review.score }).from(review).where(inArray(review.userId, ids)).orderBy(desc(review.score)),
    db
      .select({ userId: reading.userId, bookId: reading.bookId, finishedAt: reading.finishedAt })
      .from(reading)
      .where(inArray(reading.userId, ids))
      .orderBy(desc(reading.startedAt)),
    getWishes(db, ids),
  ]);

  const owned = new Set(shelf.map((b) => titleKey(b.title)));
  const map = planets.map(({ base, members, books, href }): Planet => {
    const byId = new Map(books.map((b) => [b.id, b]));
    // A estante amiga mostra uma obra uma vez, no endereço do primeiro exemplar.
    const first = new Map(base.kind === "minha" ? [] : groupWorks(books).flatMap((same) => same.map((b) => [b.id, same[0]!.id] as const)));
    const link = (id: string) => href(first.get(id) ?? id);
    const show = (b: Shelf[number], extra: Partial<MapBook> = {}): MapBook => ({
      key: titleKey(b.title),
      title: b.title,
      author: b.author,
      coverUrl: b.coverUrl,
      href: link(b.id),
      score: null,
      reading: false,
      owned: owned.has(titleKey(b.title)),
      ...extra,
    });
    // A mesma obra em dois exemplares aparece uma vez.
    const once = (all: MapBook[]) => groupWorks(all).map((same) => same[0]!).slice(0, MOST);
    return {
      ...base,
      people: accounts
        .filter((a) => members.includes(a.id))
        .map((a) => {
          const open = readings.filter((r) => r.userId === a.id && !r.finishedAt);
          const read = once(
            [
              ...open.map((r) => ({ bookId: r.bookId, extra: { reading: true } })),
              ...reviews.filter((r) => r.userId === a.id).map((r) => ({ bookId: r.bookId, extra: { score: r.score } })),
              ...readings.filter((r) => r.userId === a.id && r.finishedAt).map((r) => ({ bookId: r.bookId, extra: {} })),
            ].flatMap(({ bookId, extra }) => {
              const found = byId.get(bookId);
              return found ? [show(found, extra)] : [];
            }),
          );
          return {
            ...a,
            read,
            wants: wishes
              .filter((w) => w.userId === a.id && !read.some((r) => r.key === w.key))
              .slice(0, MOST)
              .map((w) => {
                const here = books.find((b) => titleKey(b.title) === w.key);
                return { key: w.key, title: w.title, author: w.author, coverUrl: w.coverUrl, href: here ? link(here.id) : null, score: null, reading: false, owned: owned.has(w.key) };
              }),
            // De quem é de fora, o que ainda não temos vem primeiro.
            has: once(books.filter((b) => b.ownerId === a.id).map((b) => show(b)).sort((x, y) => (base.kind === "minha" ? 0 : Number(x.owned) - Number(y.owned)))),
          };
        }),
    };
  });
  return { families: families.map(({ id, name }) => ({ id, name })), center: mine?.id ?? null, planets: map };
}
