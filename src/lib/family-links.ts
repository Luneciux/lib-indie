import { and, asc, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { book, family, familyLink, familyLinkRequest, familyMember, familyViewer, loan, user } from "@/db/schema";
import { getFamilies, getFriends, isUuid, requireAdmin, requireFamily, requireOwner, UserError } from "./library";

// Família amiga é uma de que não faço parte, mas posso olhar: o dono dela me chamou como visita.
// As ligações antigas entre duas famílias, em que todos de uma veem a outra, continuam valendo até alguém desfazer.
// Quem olha vê os livros e as avaliações, e nunca livro escondido, com quem está cada um nem se está emprestado, casas, endereços nem pessoas cadastradas.

const pair = (a: string, b: string) => (a < b ? { familyA: a, familyB: b } : { familyA: b, familyB: a });
const isPair = (a: string, b: string) => {
  const { familyA, familyB } = pair(a, b);
  return and(eq(familyLink.familyA, familyA), eq(familyLink.familyB, familyB));
};

// ---- Visitas ----

/** O dono chama alguém para só olhar a família. A pessoa responde pelo sino. */
export async function inviteViewer(db: Db, userId: string, familyId: string, toUserId: string) {
  const mine = await requireOwner(db, userId, familyId);
  if (mine.members.some((m) => m.id === toUserId)) throw new UserError("Essa pessoa já é da família.");
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.id, toUserId));
  if (!found) throw new UserError("Essa conta não existe mais.");
  await db.insert(familyViewer).values({ familyId, userId: toUserId }).onConflictDoNothing();
}

const viewerIs = (familyId: string, userId: string) => and(eq(familyViewer.familyId, familyId), eq(familyViewer.userId, userId));

export async function acceptView(db: Db, userId: string, familyId: string) {
  const done = isUuid(familyId)
    ? await db.update(familyViewer).set({ acceptedAt: new Date() }).where(viewerIs(familyId, userId)).returning({ id: familyViewer.familyId })
    : [];
  if (!done.length) throw new UserError("Este convite foi cancelado.");
}

/** Recusa, deixa de ver, ou o dono cancela e tira a visita. */
export async function removeViewer(db: Db, userId: string, familyId: string, who: string) {
  if (who !== userId) await requireOwner(db, userId, familyId);
  if (isUuid(familyId)) await db.delete(familyViewer).where(viewerIs(familyId, who));
}

/** Quem olha esta família de fora. Só quem é dela pode saber. */
export async function getViewers(db: Db, userId: string, familyId: string) {
  await requireFamily(db, userId, familyId);
  return db
    .select({ id: user.id, name: user.name, image: user.image, acceptedAt: familyViewer.acceptedAt })
    .from(familyViewer)
    .innerJoin(user, eq(user.id, familyViewer.userId))
    .where(eq(familyViewer.familyId, familyId))
    .orderBy(asc(user.name));
}

// ---- Ligação entre duas famílias ----

/** Quem aceita diz com qual das famílias dele. */
export async function answerFamilyLink(db: Db, userId: string, familyId: string, withFamilyId: string | null) {
  if (withFamilyId === familyId) throw new UserError("Escolha outra família.");
  if (withFamilyId) await requireAdmin(db, userId, withFamilyId);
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
  await requireAdmin(db, userId, familyId);
  if (isUuid(otherId)) await db.delete(familyLink).where(isPair(familyId, otherId));
}

/** Famílias que posso olhar, por convite do dono ou porque uma das minhas se ligou a ela. */
export async function getLinkedFamilies(db: Db, userId: string) {
  const mine = await getFamilies(db, userId);
  const ids = mine.map((f) => f.id);
  const [links, views] = await Promise.all([
    ids.length ? db.select().from(familyLink).where(or(inArray(familyLink.familyA, ids), inArray(familyLink.familyB, ids))) : [],
    db
      .select({ id: familyViewer.familyId })
      .from(familyViewer)
      .where(and(eq(familyViewer.userId, userId), isNotNull(familyViewer.acceptedAt))),
  ]);
  // Quem está nas duas já vê a outra por inteiro.
  const others: { id: string; through: string | null }[] = [
    ...links
      .flatMap((l) => [
        { id: l.familyB, through: l.familyA },
        { id: l.familyA, through: l.familyB },
      ])
      .filter((l) => ids.includes(l.through)),
    ...views.map((v) => ({ id: v.id, through: null })),
  ].filter((o) => !ids.includes(o.id));
  if (!others.length) return [];
  const rows = await db
    .select({ id: family.id, name: family.name, city: family.city, userId: familyMember.userId, shares: familyMember.sharesBooks })
    .from(family)
    .innerJoin(familyMember, eq(familyMember.familyId, family.id))
    .where(inArray(family.id, others.map((o) => o.id)))
    .orderBy(asc(family.name));
  return [...new Map(rows.map((r) => [r.id, r])).values()].map(({ id, name, city }) => ({
    id,
    name,
    city,
    /** As minhas famílias ligadas a esta. */
    through: mine.filter((f) => others.some((o) => o.id === id && o.through === f.id)),
    /** Vejo por convite do dono. */
    viewer: views.some((v) => v.id === id),
    members: rows.filter((r) => r.id === id).map((r) => r.userId),
    /** Quem mostra os livros na família. */
    owners: rows.filter((r) => r.id === id && r.shares).map((r) => r.userId),
  }));
}

/** As estantes que posso olhar para pegar recomendações: famílias amigas e amigos. */
export async function friendsOfMine(db: Db, userId: string) {
  const [linked, friends] = await Promise.all([getLinkedFamilies(db, userId), getFriends(db, userId)]);
  const groups = [
    ...linked.map((f) => ({ kind: "familia" as const, id: f.id, name: f.name, city: f.city, members: f.members, owners: f.owners })),
    ...friends.map((f) => ({ kind: "amigo" as const, id: f.id, name: f.name, city: "", members: [f.id], owners: [f.id] })),
  ];
  const owners = [...new Set(groups.flatMap((g) => g.owners))];
  if (!groups.length) return [];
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
  return groups.map((g) => ({ ...g, books: books.filter((b) => g.owners.includes(b.ownerId)).map((b) => ({ ...b, lent: b.lent && g.kind === "amigo" })) }));
}
