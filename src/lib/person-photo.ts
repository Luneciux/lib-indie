import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { person, personPhoto } from "@/db/schema";
import { characterUrl } from "./characters";
import { checkFace, type Face } from "./face";
import { getPeople, isUuid, requirePerson } from "./library";

/** Foto ou personagem de quem não tem conta. Quem pode editar a pessoa pode trocar. */
export async function setPersonFace(db: Db, userId: string, personId: string, face: Face) {
  checkFace(face);
  const { photo, character } = face;
  if (photo === undefined && !character) return;
  await requirePerson(db, userId, personId);
  await db.transaction(async (tx) => {
    await tx.delete(personPhoto).where(eq(personPhoto.personId, personId));
    let image = character ? characterUrl(character) : null;
    if (photo && !character) {
      const [saved] = await tx.insert(personPhoto).values({ personId, photo }).returning({ id: personPhoto.id });
      image = `/pessoa/${saved!.id}`;
    }
    await tx.update(person).set({ image }).where(eq(person.id, personId));
  });
}

/** Só para quem vê a pessoa: ela não tem conta e não escolheu aparecer. */
export async function getPersonPhoto(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  const [found] = await db.select({ personId: personPhoto.personId, photo: personPhoto.photo }).from(personPhoto).where(eq(personPhoto.id, id));
  if (!found || !(await getPeople(db, userId)).some((p) => p.id === found.personId)) return null;
  return found.photo;
}
