import { and, asc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { book, family, familyLink, familyLinkRequest, familyMember, loan, user } from "@/db/schema";
import { getFamilies, getFriends, isUuid, UserError } from "./library";

// Famílias amigas veem os livros e as avaliações uma da outra, para trocar recomendações.
// Nunca veem livro escondido, com quem está cada um nem se está emprestado, casas, endereços nem pessoas cadastradas.

const pair = (a: string, b: string) => (a < b ? { familyA: a, familyB: b } : { familyA: b, familyB: a });
const isPair = (a: string, b: string) => {
  const { familyA, familyB } = pair(a, b);
  return and(eq(familyLink.familyA, familyA), eq(familyLink.familyB, familyB));
};

async function myFamily(db: Db, userId: string, familyId: string) {
  const found = (await getFamilies(db, userId)).find((f) => f.id === familyId);
  if (!found) throw new UserError("Você não está nessa família.");
  return found;
}

export async function askFamilyLink(db: Db, userId: string, familyId: string, toUserId: string) {
  const mine = await myFamily(db, userId, familyId);
  if (mine.members.some((m) => m.id === toUserId)) throw new UserError("Essa pessoa já é da família.");
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.id, toUserId));
  if (!found) throw new UserError("Essa conta não existe mais.");
  await db.insert(familyLinkRequest).values({ familyId, fromUserId: userId, toUserId }).onConflictDoNothing();
}

/** Quem aceita diz com qual das famílias dele. */
export async function answerFamilyLink(db: Db, userId: string, familyId: string, withFamilyId: string | null) {
  if (withFamilyId === familyId) throw new UserError("Escolha outra família.");
  if (withFamilyId) await myFamily(db, userId, withFamilyId);
  await db.transaction(async (tx) => {
    const found = isUuid(familyId)
      ? await tx
          .delete(familyLinkRequest)
          .where(and(eq(familyLinkRequest.familyId, familyId), eq(familyLinkRequest.toUserId, userId)))
          .returning({ id: familyLinkRequest.familyId })
      : [];
    if (!withFamilyId) return;
    if (!found.length) throw new UserError("Este pedido foi cancelado.");
    await tx.insert(familyLink).values(pair(familyId, withFamilyId)).onConflictDoNothing();
  });
}

export async function removeFamilyLink(db: Db, userId: string, familyId: string, otherId: string) {
  await myFamily(db, userId, familyId);
  if (isUuid(otherId)) await db.delete(familyLink).where(isPair(familyId, otherId));
}

/** Famílias amigas das minhas, com qual das minhas cada uma se ligou. */
export async function getLinkedFamilies(db: Db, userId: string) {
  const mine = await getFamilies(db, userId);
  const ids = mine.map((f) => f.id);
  if (!ids.length) return [];
  const links = await db.select().from(familyLink).where(or(inArray(familyLink.familyA, ids), inArray(familyLink.familyB, ids)));
  // Quem está nas duas já vê a outra por inteiro.
  const others = links
    .flatMap((l) => [
      { id: l.familyB, through: l.familyA },
      { id: l.familyA, through: l.familyB },
    ])
    .filter((l) => ids.includes(l.through) && !ids.includes(l.id));
  if (!others.length) return [];
  const rows = await db
    .select({ id: family.id, name: family.name, city: family.city, userId: familyMember.userId })
    .from(family)
    .innerJoin(familyMember, eq(familyMember.familyId, family.id))
    .where(inArray(family.id, others.map((o) => o.id)))
    .orderBy(asc(family.name));
  return [...new Map(rows.map((r) => [r.id, r])).values()].map(({ id, name, city }) => ({
    id,
    name,
    city,
    through: others.filter((o) => o.id === id).map((o) => mine.find((f) => f.id === o.through)!),
    members: rows.filter((r) => r.id === id).map((r) => r.userId),
  }));
}

/** As estantes que posso olhar para pegar recomendações: famílias amigas e amigos. */
export async function friendsOfMine(db: Db, userId: string) {
  const [linked, friends] = await Promise.all([getLinkedFamilies(db, userId), getFriends(db, userId)]);
  const groups = [
    ...linked.map((f) => ({ kind: "familia" as const, id: f.id, name: f.name, city: f.city, members: f.members })),
    ...friends.map((f) => ({ kind: "amigo" as const, id: f.id, name: f.name, city: "", members: [f.id] })),
  ];
  const owners = [...new Set(groups.flatMap((g) => g.members))];
  if (!owners.length) return [];
  const books = await db
    .select({
      id: book.id,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      genre: book.genre,
      ownerId: book.ownerId,
      lent: sql<boolean>`${loan.id} is not null`,
    })
    .from(book)
    .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
    .where(and(inArray(book.ownerId, owners), ne(book.privacy, "escondido"), eq(book.houseOnly, false)))
    .orderBy(asc(book.title));
  return groups.map((g) => ({ ...g, books: books.filter((b) => g.members.includes(b.ownerId)).map((b) => ({ ...b, lent: b.lent && g.kind === "amigo" })) }));
}
