import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { wish } from "@/db/schema";
import { getShelf } from "./library";
import { getLists, setInList } from "./lists";
import { getReadShelf, readingOf, setRead, startMany, stopReading, toReview } from "./reading";
import { groupWorks, sameWork } from "./title";
import { getWishList, setWish, type WishPlace } from "./wishes";

// As três listas prontas e as que a pessoa cria têm a mesma tela: capas, editar e adicionar.

export type ListBook = {
  /** O que tira o livro da lista. Em Quero ler é a chave do desejo, porque o livro pode não estar na estante. */
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  /** Vazio: não está na estante. */
  href: string | null;
  /** Já li: "avaliar" ou "avaliado". */
  state?: "avaliar" | "avaliado";
  /** Quero ler: onde o livro está. */
  place?: WishPlace;
};
type Work = { id: string; title: string; author: string; coverUrl: string | null };
export type ListView = {
  id: string;
  name: string;
  /** Criada pela pessoa: dá para mudar o nome e apagar. */
  own: boolean;
  books: ListBook[];
  /** Os da estante que ainda podem entrar. */
  others: Work[];
};

const plain = ({ id, title, author, coverUrl }: Work): Work => ({ id, title, author, coverUrl });

/** Uma das minhas listas, pronta ou criada. */
export async function getListView(db: Db, userId: string, id: string): Promise<ListView | null> {
  if (id === "quero-ler" || id === "estou-lendo" || id === "ja-li") {
    const [shelf, wishes] = await Promise.all([getReadShelf(db, userId), id === "quero-ler" ? getWishList(db, userId) : []]);
    if (id === "quero-ler")
      return {
        id,
        name: "Quero ler",
        own: false,
        books: wishes.map((w) => ({ id: w.key, title: w.title, author: w.author, coverUrl: w.coverUrl, href: w.href ?? null, place: w.place })),
        others: shelf.filter((b) => !b.read && !wishes.some((w) => sameWork(w, b))).map(plain),
      };
    if (id === "estou-lendo")
      return {
        id,
        name: "Estou lendo",
        own: false,
        books: readingOf(shelf).map((b) => ({ ...plain(b), id: b.readingId!, href: `/livro/${b.readingId}` })),
        others: shelf.filter((b) => !b.reading).map(plain),
      };
    const waiting = new Set(toReview(shelf).map((b) => b.id));
    return {
      id,
      name: "Já li",
      own: false,
      books: shelf.filter((b) => b.read).map((b) => ({ ...plain(b), href: `/livro/${b.id}`, ...(b.reviewed ? { state: "avaliado" as const } : waiting.has(b.id) && { state: "avaliar" as const }) })),
      others: shelf.filter((b) => !b.read).map(plain),
    };
  }
  const [lists, shelf] = await Promise.all([getLists(db, userId), getShelf(db, userId)]);
  const list = lists.find((l) => l.id === id);
  if (!list) return null;
  const inside = new Set(list.bookIds);
  return {
    id,
    name: list.name,
    own: true,
    books: list.books.map((b) => ({ ...plain(b), href: `/livro/${b.id}` })),
    others: groupWorks(shelf.filter((b) => !inside.has(b.id))).map((copies) => ({ ...plain(copies[0]!), coverUrl: copies.find((c) => c.coverUrl)?.coverUrl ?? null })),
  };
}

/** counts só vale em Já li: se os livros entram nas métricas. */
export async function addToList(db: Db, userId: string, id: string, bookIds: string[], counts = false) {
  if (id === "estou-lendo") return startMany(db, userId, bookIds);
  if (id === "ja-li") return setRead(db, userId, bookIds, [], counts);
  if (id !== "quero-ler") return setInList(db, userId, id, bookIds, true);
  const picked = new Set(bookIds);
  for (const b of (await getShelf(db, userId)).filter((b) => picked.has(b.id))) await setWish(db, userId, b, true);
}

/** ids são os de ListBook. */
export async function removeFromList(db: Db, userId: string, id: string, ids: string[]) {
  if (!ids.length) return;
  if (id === "quero-ler") return void (await db.delete(wish).where(and(eq(wish.userId, userId), inArray(wish.key, ids))));
  if (id === "estou-lendo") {
    for (const bookId of ids) await stopReading(db, userId, bookId);
    return;
  }
  if (id !== "ja-li") return setInList(db, userId, id, ids, false);
  // O que tem avaliação continua lido.
  const view = (await getListView(db, userId, id))!;
  return setRead(db, userId, [], view.books.filter((b) => ids.includes(b.id) && b.state !== "avaliado").map((b) => b.id));
}
