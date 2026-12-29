import { and, asc, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { book, loan, reading, review, user } from "@/db/schema";
import { getCoOwners, getFamilies, getFriends, getShelf, type ShelfBook } from "./library";
import { essaysOf } from "./essays";
import { reviewsOf } from "./reading";
import { average } from "./review-score";
import { groupWorks, sameWork, titleKey } from "./title";
import { getWishes } from "./wishes";

// Amigo é alguém de fora da família. Vejo o que ele leu, quer ler e tem, e posso pedir um livro dele.
// O que ele leu pode ser de outra pessoa: aparece o livro, e nunca de quem é nem com quem está.
// Quem mora em uma casa com livros de todos tem os livros da casa inteira, e todos ali aparecem com os mesmos.
// Livro escondido, ou que só a casa vê, não aparece.

/** Os meus amigos, cada um com os livros que tem ou leu. */
export async function friendsOfMine(db: Db, userId: string) {
  const friends = await getFriends(db, userId);
  if (!friends.length) return [];
  const ids = friends.map((f) => f.id);
  const [owners, readings, reviews] = await Promise.all([
    getCoOwners(db, ids),
    db.select({ userId: reading.userId, bookId: reading.bookId, finishedAt: reading.finishedAt }).from(reading).where(inArray(reading.userId, ids)),
    db.select({ userId: review.userId, bookId: review.bookId }).from(review).where(inArray(review.userId, ids)),
  ]);
  const books = await db
    .select({ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl, genre: book.genre, ownerId: book.ownerId, loanId: loan.id })
    .from(book)
    .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
    .where(
      and(
        or(inArray(book.ownerId, [...owners.values()].flat()), inArray(book.id, [...readings, ...reviews].map((r) => r.bookId))),
        isNull(book.removedAt),
        ne(book.privacy, "escondido"),
        eq(book.houseOnly, false),
      ),
    )
    .orderBy(asc(book.title), asc(book.id));
  return friends.map(({ id, name, image }) => {
    const mine = (r: { userId: string }) => r.userId === id;
    const owns = (ownerId: string) => owners.get(id)!.includes(ownerId);
    const done = new Set([...reviews.filter(mine), ...readings.filter(mine)].map((r) => r.bookId));
    const open = new Set(readings.filter((r) => mine(r) && !r.finishedAt).map((r) => r.bookId));
    return {
      id,
      name,
      image,
      books: books
        .filter((b) => owns(b.ownerId) || done.has(b.id))
        .map(({ ownerId, loanId, ...b }) => ({ ...b, own: owns(ownerId), lent: owns(ownerId) && loanId !== null, read: done.has(b.id), reading: open.has(b.id) })),
    };
  });
}

type Friend = Awaited<ReturnType<typeof friendsOfMine>>[number];

/** Os livros de um amigo com um cartão por obra: o que está lendo, depois as melhores notas dele. */
export async function friendShelf(db: Db, userId: string, friend: Friend) {
  const ids = friend.books.map((b) => b.id);
  const [reviews, essays, mine] = await Promise.all([reviewsOf(db, ids, [friend.id]), essaysOf(db, ids, [friend.id]), getShelf(db, userId)]);
  return groupWorks(friend.books)
    .map((copies) => {
      const { id, title, author, genre } = copies[0]!;
      const opinions = reviews.filter((r) => copies.some((c) => c.id === r.bookId));
      const own = copies.filter((c) => c.own);
      return {
        id,
        title,
        author,
        genre,
        coverUrl: copies.find((c) => c.coverUrl)?.coverUrl ?? null,
        read: copies.some((c) => c.read),
        reading: copies.some((c) => c.reading),
        /** O exemplar que dá para pedir emprestado, de preferência um que esteja em casa. */
        copyId: (own.find((c) => !c.lent) ?? own[0])?.id ?? null,
        lent: own.length > 0 && own.every((c) => c.lent),
        reviews: opinions,
        essay: essays.find((e) => copies.some((c) => c.id === e.bookId)) ?? null,
        score: average(opinions.map((r) => r.score)),
        owned: mine.some((b) => sameWork(b, copies[0]!)),
      };
    })
    .sort((a, b) => Number(b.reading) - Number(a.reading) || (b.score ?? -1) - (a.score ?? -1) || a.title.localeCompare(b.title, "pt-BR"));
}

export type FriendBook = Awaited<ReturnType<typeof friendShelf>>[number];
export type Recommendation = FriendBook & { from: { id: string; name: string } };

/** O que os amigos deram nota 7 ou mais e ainda não temos. */
export async function recommendations(db: Db, userId: string, friends: Friend[]): Promise<Recommendation[]> {
  const shelves = await Promise.all(
    friends.map(async (f) => (await friendShelf(db, userId, f)).map((b) => ({ ...b, from: { id: f.id, name: f.name } }))),
  );
  const good = shelves.flat().filter((b) => !b.owned && (b.score ?? 0) >= 70);
  // Dois amigos podem gostar do mesmo livro: a obra aparece uma vez, com a maior nota.
  return groupWorks(good.sort((a, b) => b.score! - a.score!)).map((same) => same[0]!);
}

// ---- Leu, quer ler e tem ----

export type PersonBook = { key: string; title: string; author: string; coverUrl: string | null; href: string | null; score: number | null; reading: boolean; genre: string; /** Já temos na nossa estante. */ owned: boolean };
export type PersonBooks = { id: string; name: string; image: string | null; read: PersonBook[]; wants: PersonBook[]; has: PersonBook[] };
const MOST = 40;

type Wish = Awaited<ReturnType<typeof getWishes>>[number];
/** O que a pessoa quer ler e ainda não leu. */
const wantsOf = (id: string, wishes: Wish[], read: PersonBook[], owned: Set<string>, find: (key: string) => string | null, most: number): PersonBook[] =>
  wishes
    .filter((w) => w.userId === id && !read.some((r) => r.key === w.key))
    .slice(0, most)
    .map(({ key, title, author, coverUrl }) => ({ key, title, author, coverUrl, href: find(key), score: null, reading: false, genre: "", owned: owned.has(key) }));

export async function getFriendBooks(db: Db, userId: string, most = MOST, only?: string): Promise<PersonBooks[]> {
  const friends = (await friendsOfMine(db, userId)).filter((f) => !only || f.id === only);
  const [shelves, wishes, mine] = await Promise.all([
    Promise.all(friends.map((f) => friendShelf(db, userId, f))),
    getWishes(db, friends.map((f) => f.id)),
    getShelf(db, userId),
  ]);
  const owned = new Set(mine.map((b) => titleKey(b.title)));
  return friends.map(({ id, name, image }, i) => {
    const shelf = shelves[i]!;
    const href = (bookId: string) => `/amigos/${id}#${bookId}`;
    const show = (b: FriendBook): PersonBook => ({
      key: titleKey(b.title),
      title: b.title,
      author: b.author,
      coverUrl: b.coverUrl,
      href: href(b.id),
      score: b.score,
      reading: b.reading,
      genre: b.genre,
      owned: b.owned,
    });
    const read = shelf.filter((b) => b.read).slice(0, most).map(show);
    return {
      id,
      name,
      image,
      read,
      wants: wantsOf(id, wishes, read, owned, (key) => {
        const here = shelf.find((b) => titleKey(b.title) === key);
        return here ? href(here.id) : null;
      }, most),
      // O que ainda não temos vem primeiro.
      has: shelf
        .filter((b) => b.copyId)
        .sort((a, b) => Number(a.owned) - Number(b.owned))
        .slice(0, most)
        .map(show),
    };
  });
}

/** O que estas pessoas da minha família, ou eu, leram, querem ler e têm. Só entram os livros de `books`. */
export async function getFamilyBooks(db: Db, userId: string, ids: string[], books?: ShelfBook[], most = MOST): Promise<PersonBooks[]> {
  const shelf = await getShelf(db, userId);
  books ??= shelf;
  const [owners, accounts, reviews, readings, wishes] = await Promise.all([
    getCoOwners(db, ids),
    db.select({ id: user.id, name: user.name, image: user.image }).from(user).where(inArray(user.id, ids)).orderBy(user.name),
    db.select({ userId: review.userId, bookId: review.bookId, score: review.score }).from(review).where(inArray(review.userId, ids)).orderBy(sql`${review.score} desc nulls last`),
    db
      .select({ userId: reading.userId, bookId: reading.bookId, finishedAt: reading.finishedAt })
      .from(reading)
      .where(inArray(reading.userId, ids))
      .orderBy(desc(reading.startedAt)),
    getWishes(db, ids),
  ]);
  const byId = new Map(books.map((b) => [b.id, b]));
  const owned = new Set(shelf.map((b) => titleKey(b.title)));
  const show = (b: (typeof books)[number], extra: Partial<PersonBook> = {}): PersonBook => ({
    key: titleKey(b.title),
    title: b.title,
    author: b.author,
    coverUrl: b.coverUrl,
    href: `/livro/${b.id}`,
    score: null,
    reading: false,
    genre: b.genre,
    owned: true,
    ...extra,
  });
  // A mesma obra em dois exemplares aparece uma vez.
  const once = (all: PersonBook[]) => groupWorks(all).map((same) => same[0]!).slice(0, most);
  // Nos livros de todos da casa, cada morador tem os mesmos. O escondido fica fora até para quem escondeu: a diferença no número o entregaria.
  const has = (id: string) => {
    const all = owners.get(id)!;
    return books!.filter((b) => all.includes(b.ownerId) && (all.length === 1 || b.privacy !== "escondido"));
  };
  return accounts.map((a): PersonBooks => {
    const read = once(
      [
        ...readings.filter((r) => r.userId === a.id && !r.finishedAt).map((r) => ({ bookId: r.bookId, extra: { reading: true } })),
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
      wants: wantsOf(a.id, wishes, read, owned, (key) => {
        const here = books.find((b) => titleKey(b.title) === key);
        return here ? `/livro/${here.id}` : null;
      }, most),
      has: once(has(a.id).map((b) => show(b))),
    };
  });
}

// ---- Mapa ----

export type Planet = { kind: "minha" | "amigo"; id: string; name: string; people: PersonBooks[] };

/** A minha primeira família no meio, e em volta os amigos que não são dela. */
export async function getFriendMap(db: Db, userId: string, friends: PersonBooks[]): Promise<Planet[]> {
  const [families, shelf] = await Promise.all([getFamilies(db, userId), getShelf(db, userId)]);
  const mine = families[0] ?? null;
  const ids = mine?.members.map((m) => m.id) ?? [userId];
  const sharing = mine ? mine.members.filter((m) => m.sharesBooks || m.id === userId).map((m) => m.id) : ids;
  const books = shelf.filter((b) => sharing.includes(b.ownerId));
  const people = await getFamilyBooks(db, userId, ids, books);
  return [
    { kind: "minha", id: mine?.id ?? "eu", name: mine?.name ?? "Você", people },
    ...friends.filter((f) => !ids.includes(f.id)).map((f): Planet => ({ kind: "amigo", id: f.id, name: f.name, people: [f] })),
  ];
}
