import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { essay, user } from "@/db/schema";
import { MAX_BODY, MAX_TITLE } from "./essay-import";
import { getBook, UserError } from "./library";
import { getCopies } from "./reading";

// A resenha é da obra, como a avaliação: uma por pessoa, em qualquer exemplar que ela veja.

async function copyIds(db: Db, userId: string, bookId: string) {
  const book = await getBook(db, userId, bookId);
  if (!book) throw new UserError("Livro não encontrado.");
  return { book, ids: (await getCopies(db, userId, book)).map((c) => c.id) };
}

export async function saveEssay(db: Db, userId: string, bookId: string, input: { title: string; body: string }) {
  const { book, ids } = await copyIds(db, userId, bookId);
  const body = input.body.trim();
  if (!body) throw new UserError("Escreva a resenha antes de publicar.");
  if (body.length > MAX_BODY) throw new UserError(`A resenha pode ter até ${MAX_BODY.toLocaleString("pt-BR")} caracteres.`);
  const values = { title: input.title.trim().slice(0, MAX_TITLE) || `Sobre ${book.title}`.slice(0, MAX_TITLE), body, updatedAt: new Date() };
  const [before] = await db
    .select({ bookId: essay.bookId })
    .from(essay)
    .where(and(eq(essay.userId, userId), inArray(essay.bookId, ids)))
    .limit(1);
  await db
    .insert(essay)
    .values({ userId, bookId: before?.bookId ?? bookId, ...values })
    .onConflictDoUpdate({ target: [essay.userId, essay.bookId], set: values });
}

export async function deleteEssay(db: Db, userId: string, bookId: string) {
  const { ids } = await copyIds(db, userId, bookId);
  await db.delete(essay).where(and(eq(essay.userId, userId), inArray(essay.bookId, ids)));
}

/** Resenhas destes livros feitas por estas pessoas. Quem chama confere o que pode ser visto. */
export async function essaysOf(db: Db, bookIds: string[], authors: string[]) {
  if (!bookIds.length || !authors.length) return [];
  return db
    .select({
      bookId: essay.bookId,
      userId: essay.userId,
      name: user.name,
      image: user.image,
      title: essay.title,
      body: essay.body,
      createdAt: essay.createdAt,
      updatedAt: essay.updatedAt,
    })
    .from(essay)
    .innerJoin(user, eq(user.id, essay.userId))
    .where(and(inArray(essay.bookId, bookIds), inArray(essay.userId, authors)))
    .orderBy(asc(essay.createdAt));
}

/** O começo da resenha, até o fim de uma palavra. */
export function excerpt(body: string, most = 220) {
  const text = body.replace(/\s+/g, " ").trim();
  return text.length <= most ? text : `${text.slice(0, most).replace(/[\s,.;:!?]*\s\S*$/, "")}…`;
}

/** Minutos de leitura, a 200 palavras por minuto. */
export const readingMinutes = (body: string) => Math.max(1, Math.round(body.trim().split(/\s+/).length / 200));
