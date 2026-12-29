import { and, asc, eq, inArray, isNull, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { book, familyHouse, familyMember, house, houseInvite, houseRequest, person, resident, user } from "@/db/schema";
import { absorbHouse, familiesOfHouse, getBook, joinFamily, leave, moveTo, requireMyHouse, UserError } from "./library";

// O responsável pela casa é quem a criou, até passar para outra pessoa ou se mudar.

/** Quem tem conta e mora comigo, mesmo sem estar nas minhas famílias. */
export async function getResidents(db: Db, userId: string) {
  const home = db.select({ id: resident.houseId }).from(resident).where(eq(resident.userId, userId));
  return db
    .select({ id: user.id, name: user.name, image: user.image, houseId: resident.houseId, ownsHouse: resident.isOwner })
    .from(resident)
    .innerJoin(user, eq(user.id, resident.userId))
    .where(inArray(resident.houseId, home))
    .orderBy(asc(user.name));
}

async function requireResident(db: Db, userId: string, targetId: string) {
  const mine = await requireMyHouse(db, userId);
  if (targetId === userId || !(await getResidents(db, userId)).some((r) => r.id === targetId))
    throw new UserError("Escolha alguém que mora com você.");
  return mine;
}

export async function passHouse(db: Db, userId: string, toUserId: string) {
  await requireResident(db, userId, toUserId);
  await db.transaction(async (tx) => {
    await tx.update(resident).set({ isOwner: false }).where(eq(resident.userId, userId));
    await tx.update(resident).set({ isOwner: true }).where(eq(resident.userId, toUserId));
  });
}

/** Tira da casa. A pessoa fica com os livros e a conta, e cadastra outra casa quando abrir o app. */
export async function removeResident(db: Db, userId: string, targetId: string, fromFamilies: boolean) {
  const mine = await requireResident(db, userId, targetId);
  await db.transaction(async (tx) => {
    await tx.delete(resident).where(and(eq(resident.userId, targetId), eq(resident.houseId, mine.id)));
    await tx.delete(houseInvite).where(and(eq(houseInvite.houseId, mine.id), eq(houseInvite.fromUserId, targetId)));
    await tx
      .update(person)
      .set({ houseId: null })
      .where(and(eq(person.ownerId, targetId), isNull(person.familyId), eq(person.houseId, mine.id)));

    // A casa sai das famílias em que só entrou por causa dessa pessoa.
    const other = alias(familyMember, "other");
    const gone = await tx
      .select({ id: familyHouse.familyId })
      .from(familyHouse)
      .innerJoin(familyMember, and(eq(familyMember.familyId, familyHouse.familyId), eq(familyMember.userId, targetId)))
      .where(
        and(
          eq(familyHouse.houseId, mine.id),
          notExists(
            tx
              .select({ id: other.userId })
              .from(other)
              .innerJoin(resident, eq(resident.userId, other.userId))
              .where(and(eq(other.familyId, familyHouse.familyId), eq(resident.houseId, mine.id))),
          ),
        ),
      );
    const ids = gone.map((f) => f.id);
    if (ids.length) {
      await tx
        .update(person)
        .set({ houseId: null, address: sql`coalesce(nullif(${person.address}, ''), ${mine.address})` })
        .where(and(inArray(person.familyId, ids), eq(person.houseId, mine.id)));
      await tx.delete(familyHouse).where(and(inArray(familyHouse.familyId, ids), eq(familyHouse.houseId, mine.id)));
    }

    if (!fromFamilies) return;
    const ours = tx.select({ id: familyMember.familyId }).from(familyMember).where(eq(familyMember.userId, userId));
    const shared = await tx
      .select({ id: familyMember.familyId })
      .from(familyMember)
      .where(and(eq(familyMember.userId, targetId), inArray(familyMember.familyId, ours)));
    for (const f of shared) await leave(tx, targetId, f.id);
  });
}

/** Os livros da casa passam a ser de todos que moram nela, ou voltam a ser de quem adicionou. */
export async function setJointBooks(db: Db, userId: string, joint: boolean) {
  const mine = await requireMyHouse(db, userId);
  await db.update(house).set({ jointBooks: joint }).where(eq(house.id, mine.id));
}

/** Esconde da família um livro de quem mora na casa, ou volta a mostrar. */
export async function setHouseOnly(db: Db, userId: string, bookId: string, houseOnly: boolean) {
  const target = await getBook(db, userId, bookId);
  if (!target) throw new UserError("Livro não encontrado.");
  if (target.houseOwner?.id !== userId) throw new UserError("Só o responsável pela casa pode mudar isso.");
  await db.update(book).set({ houseOnly }).where(eq(book.id, bookId));
}

export async function answerHouseRequest(db: Db, userId: string, fromUserId: string, accept: boolean) {
  const mine = await requireMyHouse(db, userId);
  await db.transaction(async (tx) => {
    const [found] = await tx
      .delete(houseRequest)
      .where(and(eq(houseRequest.userId, fromUserId), eq(houseRequest.houseId, mine.id)))
      .returning({ merge: houseRequest.merge });
    if (!accept) return;
    if (!found) throw new UserError("Este pedido foi cancelado.");
    const [before] = await tx.select().from(resident).where(eq(resident.userId, fromUserId));
    if (found.merge && before && before.houseId !== mine.id) await absorbHouse(tx, fromUserId, before.houseId, mine.id);
    else await moveTo(tx, fromUserId, mine.id);
    // Quem acabou de chegar ao app entra também nas famílias da casa.
    const [has] = await tx.select({ id: familyMember.familyId }).from(familyMember).where(eq(familyMember.userId, fromUserId)).limit(1);
    if (!has) for (const f of await familiesOfHouse(tx, userId, mine.id)) await joinFamily(tx, fromUserId, f.id);
  });
}

/** O meu pedido para morar em uma casa, se ninguém respondeu ainda. */
export async function getMyHouseRequest(db: Db, userId: string) {
  const [asked] = await db
    .select({ id: house.id, name: house.name })
    .from(houseRequest)
    .innerJoin(house, eq(house.id, houseRequest.houseId))
    .where(eq(houseRequest.userId, userId));
  return asked ?? null;
}

export async function cancelHouseRequest(db: Db, userId: string) {
  await db.delete(houseRequest).where(eq(houseRequest.userId, userId));
}
