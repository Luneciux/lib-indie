import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { family, familyHouse, familyMember, house, person } from "@/db/schema";
import { dropEmptyHouses, getFamilies, getShelf, leave, requireAdmin, requireOwner, UserError } from "./library";
import { sameWork } from "./title";

// Cada família tem um dono. Ele edita, apaga, dá admin e pode passar a família para outra pessoa.
// O admin convida, tira membros e cuida das casas e das famílias amigas.

const isMember = (familyId: string, userId: string) => and(eq(familyMember.familyId, familyId), eq(familyMember.userId, userId));

export async function setAdmin(db: Db, userId: string, familyId: string, targetId: string, admin: boolean) {
  const fam = await requireOwner(db, userId, familyId);
  if (targetId === userId || !fam.members.some((m) => m.id === targetId)) throw new UserError("Escolha outra pessoa da família.");
  await db.update(familyMember).set({ role: admin ? "admin" : "membro" }).where(isMember(fam.id, targetId));
}

/** Quem passa a família continua como admin. */
export async function passFamily(db: Db, userId: string, familyId: string, targetId: string) {
  const fam = await requireOwner(db, userId, familyId);
  if (targetId === userId || !fam.members.some((m) => m.id === targetId)) throw new UserError("Escolha outra pessoa da família.");
  await db.transaction(async (tx) => {
    await tx.update(familyMember).set({ role: "admin" }).where(isMember(fam.id, userId));
    await tx.update(familyMember).set({ role: "dono" }).where(isMember(fam.id, targetId));
  });
}

/** O dono tira qualquer um; o admin, só quem não é dono nem admin. */
export async function removeMember(db: Db, userId: string, familyId: string, targetId: string) {
  const fam = await requireAdmin(db, userId, familyId);
  const target = fam.members.find((m) => m.id === targetId);
  if (!target || targetId === userId) throw new UserError("Escolha outra pessoa da família.");
  if (target.role !== "membro") await requireOwner(db, userId, fam.id);
  await db.transaction((tx) => leave(tx, targetId, fam.id));
}

/** Os livros, as contas e as casas continuam com cada um. */
export async function deleteFamily(db: Db, userId: string, familyId: string) {
  const fam = await requireOwner(db, userId, familyId);
  await db.transaction(async (tx) => {
    // Quem não tem conta continua com quem cadastrou, com o endereço da casa em que morava.
    await tx
      .update(person)
      .set({
        familyId: null,
        houseId: null,
        address: sql`coalesce(nullif(${person.address}, ''), (select ${house.address} from ${house} where ${house.id} = ${person.houseId}), '')`,
      })
      .where(eq(person.familyId, fam.id));
    const linked = await tx.select({ id: familyHouse.houseId }).from(familyHouse).where(eq(familyHouse.familyId, fam.id));
    await tx.delete(family).where(eq(family.id, fam.id));
    if (linked.length) await dropEmptyHouses(tx, linked.map((h) => h.id));
  });
}

// ---- Entrar sem os livros ----

export async function setSharesBooks(db: Db, userId: string, familyId: string, shares: boolean) {
  const changed = (await getFamilies(db, userId)).some((f) => f.id === familyId);
  if (!changed) throw new UserError("Você não está nessa família.");
  await db.update(familyMember).set({ sharesBooks: shares }).where(isMember(familyId, userId));
}

/** O que muda na estante da família quando os meus livros entrarem nela. */
export async function previewMyBooks(db: Db, userId: string, familyId: string) {
  const fam = (await getFamilies(db, userId)).find((f) => f.id === familyId);
  if (!fam) return null;
  const members = new Set(fam.members.filter((m) => m.sharesBooks && m.id !== userId).map((m) => m.id));
  const shelf = await getShelf(db, userId);
  const mine = shelf.filter((b) => b.ownerId === userId && b.privacy !== "escondido" && !b.houseOnly);
  const theirs = shelf.filter((b) => members.has(b.ownerId));
  return { total: mine.length, repeated: mine.filter((b) => theirs.some((t) => sameWork(t, b))).map((b) => b.title) };
}
