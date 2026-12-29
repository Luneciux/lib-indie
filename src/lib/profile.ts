import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { profile, user } from "@/db/schema";
import { getFamilyBooks, getFriendBooks } from "./friends";
import { clean, getFriends, getHousehold, isUuid, UserError } from "./library";
import { average } from "./review-score";

export const MAX_PHOTO = 400_000;
export const MAX_ABOUT = 200;

/** Troca o nome, a frase e a foto. Foto null volta para a da conta Google, ou para a inicial do nome. */
export async function saveProfile(db: Db, userId: string, input: { name: string; about: string; photo?: Uint8Array | null }) {
  const name = clean(input.name, 80);
  if (!name) throw new UserError("Escreva o seu nome.");
  const about = input.about.trim().replace(/\n{3,}/g, "\n\n").slice(0, MAX_ABOUT);
  const { photo } = input;
  if (photo && (photo.byteLength > MAX_PHOTO || photo[0] !== 0xff || photo[1] !== 0xd8 || photo[2] !== 0xff))
    throw new UserError("Essa foto não funciona aqui. Tente outra.");
  return db.transaction(async (tx) => {
    const [me] = await tx.select({ image: user.image }).from(user).where(eq(user.id, userId)).for("update");
    const [before] = await tx.select({ photoId: profile.photoId, accountImage: profile.accountImage }).from(profile).where(eq(profile.userId, userId));
    let image = me?.image ?? null;
    const values: Partial<typeof profile.$inferInsert> = { about, updatedAt: new Date() };
    if (photo !== undefined) {
      const own = Boolean(before?.photoId);
      const google = own ? (before!.accountImage ?? null) : image;
      const photoId = photo ? crypto.randomUUID() : null;
      // Sem foto própria, tirar é tirar a da conta também.
      image = photoId ? `/avatar/${photoId}` : own ? google : null;
      Object.assign(values, { photoId, photo, accountImage: google ?? before?.accountImage ?? null });
    }
    await tx.insert(profile).values({ userId, ...values }).onConflictDoUpdate({ target: profile.userId, set: values });
    await tx.update(user).set({ name, image, updatedAt: new Date() }).where(eq(user.id, userId));
    return { name, image };
  });
}

export async function getProfilePhoto(db: Db, id: string) {
  if (!isUuid(id)) return null;
  const [found] = await db.select({ photo: profile.photo }).from(profile).where(eq(profile.photoId, id));
  return found?.photo ?? null;
}

/** O perfil de alguém da família, de um amigo ou o meu. Para os outros, null. */
export async function getProfile(db: Db, viewerId: string, id: string) {
  const [household, friends] = await Promise.all([getHousehold(db, viewerId), getFriends(db, viewerId)]);
  const member = household.members.find((m) => m.id === id);
  if (!member && !friends.some((f) => f.id === id)) return null;
  const all = Infinity;
  const [[account], [books]] = await Promise.all([
    db
      .select({ name: user.name, image: user.image, email: user.email, since: user.createdAt, about: profile.about, photoId: profile.photoId })
      .from(user)
      .leftJoin(profile, eq(profile.userId, user.id))
      .where(eq(user.id, id)),
    member ? getFamilyBooks(db, viewerId, [id], undefined, all) : getFriendBooks(db, viewerId, all, id),
  ]);
  if (!account || !books) return null;
  const { email, about, photoId, ...rest } = account;
  const scores = books.read.flatMap((b) => b.score ?? []);
  const genres = new Map<string, number>();
  const done = books.read.filter((b) => !b.reading);
  for (const { genre } of done.length ? done : books.has) if (genre) genres.set(genre, (genres.get(genre) ?? 0) + 1);
  return {
    ...rest,
    id,
    about: about ?? "",
    isMe: id === viewerId,
    ownPhoto: photoId !== null,
    /** Só a própria pessoa vê o e-mail inteiro aqui. */
    email: id === viewerId ? email : null,
    isFriend: !member,
    // Amigo não vê casa nem família.
    house: member ? (household.houses.find((h) => h.id === member.houseId)?.name ?? null) : null,
    families: household.families.filter((f) => f.members.some((m) => m.id === id)).map((f) => f.name),
    books: { ...books, read: done },
    reading: books.read.filter((b) => b.reading),
    average: average(scores),
    genres: [...genres].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name),
  };
}

export type Profile = NonNullable<Awaited<ReturnType<typeof getProfile>>>;
