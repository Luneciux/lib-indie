import { and, asc, count, eq, sql } from "drizzle-orm";
import { cache } from "react";
import type { Db } from "@/db";
import { familyMember, familyRequest, house, houseRequest, profile, resident, user } from "@/db/schema";
import { askHouse, getHouseOwner, getMyHouse, joinFamily, requireAdmin, UserError } from "./library";

// Como a pessoa usa o app: em uma casa, com ou sem família, ou só como catálogo (solo).

/** Em que ponto a pessoa está. Sem casa e sem solo, ela ainda precisa escolher em /casa. */
export const getSetup = cache(async (db: Db, userId: string) => {
  const [row] = await db
    .select({
      hasHouse: sql<boolean>`${resident.houseId} is not null`,
      wantsSolo: sql<boolean>`coalesce(${profile.solo}, false)`,
      hasFamily: sql<boolean>`exists (select 1 from ${familyMember} mine where mine.user_id = ${user.id})`,
      roommates: sql<boolean>`exists (select 1 from ${resident} other where other.house_id = ${resident.houseId} and other.user_id <> ${user.id})`,
    })
    .from(user)
    .leftJoin(resident, eq(resident.userId, user.id))
    .leftJoin(profile, eq(profile.userId, user.id))
    .where(eq(user.id, userId));
  const { hasHouse = false, wantsSolo = false, hasFamily = false, roommates = false } = row ?? {};
  /** Ninguém mais vê esta estante por casa nem família. */
  const alone = !hasFamily && !roommates;
  const solo = wantsSolo && alone;
  return { hasHouse, hasFamily, alone, solo, ready: hasHouse || solo };
});

export const isSolo = async (db: Db, userId: string) => (await getSetup(db, userId)).solo;

export async function setSolo(db: Db, userId: string, solo: boolean) {
  if (solo && !(await getSetup(db, userId)).alone)
    throw new UserError("Você divide a estante com outras pessoas. Para usar só como catálogo, saia da família e mude de casa primeiro.");
  await db.insert(profile).values({ userId, solo }).onConflictDoUpdate({ target: profile.userId, set: { solo } });
}

// ---- Pedir para entrar, sem ter um convite ----

/** Quantos pedidos podem esperar resposta ao mesmo tempo. */
const MAX_WAITING = 5;

export async function askToJoin(db: Db, userId: string, personId: string, together: boolean) {
  if (personId === userId) throw new UserError("Essa conta é a sua.");
  const [target] = await db.select({ name: user.name }).from(user).where(eq(user.id, personId));
  if (!target) throw new UserError("Essa conta não existe mais.");
  if (together) {
    const theirs = await getMyHouse(db, personId);
    if (!theirs) throw new UserError(`${target.name} ainda não tem uma casa no app. Peça só para entrar na família.`);
    if ((await getMyHouse(db, userId))?.id === theirs.id) throw new UserError("Você já mora nessa casa.");
    return askHouse(db, userId, theirs.id);
  }
  const [waiting] = await db.select({ n: count() }).from(familyRequest).where(eq(familyRequest.fromUserId, userId));
  if (waiting!.n >= MAX_WAITING) throw new UserError("Você já tem muitos pedidos esperando. Cancele um deles antes.");
  await db.insert(familyRequest).values({ fromUserId: userId, toUserId: personId }).onConflictDoNothing();
}

/** O que eu pedi e ninguém respondeu ainda. */
export async function getMyAsks(db: Db, userId: string) {
  const [[home], families] = await Promise.all([
    db.select({ houseId: houseRequest.houseId }).from(houseRequest).innerJoin(house, eq(house.id, houseRequest.houseId)).where(eq(houseRequest.userId, userId)),
    db
      .select({ id: user.id, name: user.name })
      .from(familyRequest)
      .innerJoin(user, eq(user.id, familyRequest.toUserId))
      .where(eq(familyRequest.fromUserId, userId))
      .orderBy(asc(familyRequest.createdAt)),
  ]);
  /** Quem responde pela casa em que pedi para morar. O nome da casa só aparece depois do sim. */
  const houseOwner = home ? ((await getHouseOwner(db, home.houseId))?.name ?? null) : null;
  return { houseOwner, families };
}

export async function cancelFamilyRequest(db: Db, userId: string, toUserId: string) {
  await db.delete(familyRequest).where(and(eq(familyRequest.fromUserId, userId), eq(familyRequest.toUserId, toUserId)));
}

/** Responde quem pediu para entrar. familyId é a família em que a pessoa entra, ou null para recusar. */
export async function answerFamilyRequest(db: Db, userId: string, fromUserId: string, familyId: string | null) {
  const fam = familyId === null ? null : await requireAdmin(db, userId, familyId);
  await db.transaction(async (tx) => {
    const found = await tx
      .delete(familyRequest)
      .where(and(eq(familyRequest.fromUserId, fromUserId), eq(familyRequest.toUserId, userId)))
      .returning({ from: familyRequest.fromUserId });
    if (!fam) return;
    if (!found.length) throw new UserError("Este pedido foi cancelado.");
    // Pode ter entrado por outro convite enquanto esperava.
    if (!fam.members.some((m) => m.id === fromUserId)) await joinFamily(tx, fromUserId, fam.id);
  });
}
