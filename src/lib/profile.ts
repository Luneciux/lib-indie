import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { profile, user } from "@/db/schema";
import { ACCOUNT_PHOTO, CHARACTERS, characterUrl, isCharacter, PLAIN } from "./characters";
import { essaysOf } from "./essays";
import { friendsOfMine, getFamilyBooks, getFriendBooks } from "./friends";
import { clean, getFriends, getHousehold, getShelf, isUuid, UserError } from "./library";
import { average } from "./review-score";

export const MAX_PHOTO = 400_000;
export const MAX_ABOUT = 200;

/** Troca o nome, a frase e a foto, que pode ser um personagem ou, com ACCOUNT_PHOTO, a da conta Google. Foto null volta para a da conta Google, ou para a inicial do nome. */
export async function saveProfile(db: Db, userId: string, input: { name: string; about: string; photo?: Uint8Array | null; character?: string }) {
  const name = clean(input.name, 80);
  if (!name) throw new UserError("Escreva o seu nome.");
  const about = input.about.trim().replace(/\n{3,}/g, "\n\n").slice(0, MAX_ABOUT);
  const back = input.character === ACCOUNT_PHOTO;
  const character = back ? undefined : input.character;
  if (character && !CHARACTERS.some((c) => c.id === character || PLAIN + c.id === character)) throw new UserError("Esse personagem não existe mais. Escolha outro.");
  const photo = input.character ? null : input.photo;
  if (photo && (photo.byteLength > MAX_PHOTO || photo[0] !== 0xff || photo[1] !== 0xd8 || photo[2] !== 0xff))
    throw new UserError("Essa foto não funciona aqui. Tente outra.");
  return db.transaction(async (tx) => {
    const [me] = await tx.select({ image: user.image }).from(user).where(eq(user.id, userId)).for("update");
    const [before] = await tx.select({ photoId: profile.photoId, accountImage: profile.accountImage }).from(profile).where(eq(profile.userId, userId));
    let image = me?.image ?? null;
    const values: Partial<typeof profile.$inferInsert> = { about, updatedAt: new Date() };
    if (photo !== undefined) {
      const own = Boolean(before?.photoId) || isCharacter(image);
      const google = own ? (before?.accountImage ?? null) : image;
      const account = google ?? before?.accountImage ?? null;
      if (back && !account) throw new UserError("Não achei a foto da sua conta Google.");
      const photoId = photo ? crypto.randomUUID() : null;
      // Sem foto própria, tirar é tirar a da conta também.
      image = character ? characterUrl(character) : photoId ? `/avatar/${photoId}` : back ? account : own ? google : null;
      Object.assign(values, { photoId, photo, accountImage: account });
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
      .select({ name: user.name, image: user.image, email: user.email, since: user.createdAt, about: profile.about, photoId: profile.photoId, accountImage: profile.accountImage })
      .from(user)
      .leftJoin(profile, eq(profile.userId, user.id))
      .where(eq(user.id, id)),
    member ? getFamilyBooks(db, viewerId, [id], undefined, all) : getFriendBooks(db, viewerId, all, id),
  ]);
  if (!account || !books) return null;
  const { email, about, photoId, accountImage, ...rest } = account;
  const ownPhoto = photoId !== null || isCharacter(account.image);
  const scores = books.read.flatMap((b) => b.score ?? []);
  const genres = new Map<string, number>();
  const done = books.read.filter((b) => !b.reading);
  for (const { genre } of done.length ? done : books.has) if (genre) genres.set(genre, (genres.get(genre) ?? 0) + 1);
  return {
    ...rest,
    id,
    about: about ?? "",
    isMe: id === viewerId,
    ownPhoto,
    /** A foto da conta Google, para voltar a ela. Só a própria pessoa recebe. */
    accountPhoto: id === viewerId ? (ownPhoto || !account.image ? accountImage : account.image) : null,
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

/** As resenhas da pessoa, das mais novas para as mais antigas, só dos livros que quem vê já podia ver. */
export async function getProfileEssays(db: Db, viewerId: string, { id, isFriend }: { id: string; isFriend: boolean }) {
  const books = isFriend ? ((await friendsOfMine(db, viewerId)).find((f) => f.id === id)?.books ?? []) : await getShelf(db, viewerId);
  const essays = await essaysOf(db, books.map((b) => b.id), [id]);
  return essays.reverse().map(({ bookId, title, body, createdAt }) => {
    const { title: bookTitle, author, coverUrl } = books.find((b) => b.id === bookId)!;
    return { bookId, title, body, createdAt, book: { title: bookTitle, author, coverUrl }, href: isFriend ? `/amigos/${id}#${bookId}` : `/livro/${bookId}/resenhas/${encodeURIComponent(id)}` };
  });
}

export type Profile = NonNullable<Awaited<ReturnType<typeof getProfile>>>;
