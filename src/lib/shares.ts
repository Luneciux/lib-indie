import { and, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { bookShare, reviewAudio, user } from "@/db/schema";
import { photoCover } from "./covers";
import { getBook, UserError } from "./library";
import { getCopies, reviewsOf } from "./reading";

// Link público para recomendar um livro. Mostra o livro, o primeiro nome e a avaliação de quem mandou.
// Nunca mostra de quem é o exemplar, a casa, a família nem os empréstimos.

export async function getMyShare(db: Db, userId: string, bookId: string) {
  const [found] = await db.select().from(bookShare).where(and(eq(bookShare.userId, userId), eq(bookShare.bookId, bookId)));
  return found ?? null;
}

/** Um link por pessoa e livro: pedir de novo devolve o mesmo e só muda se o áudio vai junto. */
export async function shareBook(db: Db, userId: string, bookId: string, withAudio: boolean) {
  if (!(await getBook(db, userId, bookId))) throw new UserError("Livro não encontrado.");
  const code = Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url");
  const [saved] = await db
    .insert(bookShare)
    .values({ code, userId, bookId, withAudio })
    .onConflictDoUpdate({ target: [bookShare.userId, bookShare.bookId], set: { withAudio } })
    .returning({ code: bookShare.code });
  return saved!.code;
}

export async function unshareBook(db: Db, userId: string, bookId: string) {
  await db.delete(bookShare).where(and(eq(bookShare.userId, userId), eq(bookShare.bookId, bookId)));
}

/** O que o link mostra. Deixa de valer se quem mandou não vê mais o livro. */
export async function getShared(db: Db, code: string) {
  const [share] = await db
    .select({ userId: bookShare.userId, bookId: bookShare.bookId, withAudio: bookShare.withAudio, name: user.name, image: user.image })
    .from(bookShare)
    .innerJoin(user, eq(user.id, bookShare.userId))
    .where(eq(bookShare.code, code));
  const book = share && (await getBook(db, share.userId, share.bookId));
  if (!share || !book) return null;
  // A avaliação é da obra: pode estar em outro exemplar.
  const copies = await getCopies(db, share.userId, book);
  const [review] = await reviewsOf(db, copies.map((c) => c.id), [share.userId]);
  return {
    from: share.name.split(" ")[0]!,
    image: share.image,
    book: { title: book.title, author: book.author, coverUrl: book.coverUrl, genre: book.genre, themes: book.themes },
    review: review ? { score: review.score, comment: review.comment, answers: review.answers, questions: review.questions, hasAudio: share.withAudio && review.hasAudio } : null,
    audioOf: { userId: share.userId, bookId: review?.bookId ?? book.id },
  };
}

export async function getSharedAudio(db: Db, code: string) {
  const shared = await getShared(db, code);
  if (!shared?.review?.hasAudio) return null;
  const [found] = await db
    .select({ type: reviewAudio.type, data: reviewAudio.data })
    .from(reviewAudio)
    .where(and(eq(reviewAudio.userId, shared.audioOf.userId), eq(reviewAudio.bookId, shared.audioOf.bookId)));
  return found ?? null;
}

/** A foto da capa só abre sem conta por um link que ainda vale. */
export const isSharedCover = async (db: Db, code: string, photoId: string) =>
  (await getShared(db, code))?.book.coverUrl === photoCover(photoId);
