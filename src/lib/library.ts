import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { book, family, familyMember, friendship, invite, loan, scanUsage, user } from "@/db/schema";

/** Erro com texto pronto para mostrar na tela. */
export class UserError extends Error {}

export type Book = typeof book.$inferSelect;
export type Loan = typeof loan.$inferSelect;
export type Person = { id: string; name: string; image: string | null };
export type NewBook = { title: string; author?: string; isbn?: string | null; coverUrl?: string | null };
export type ShelfBook = Book & { ownerName: string; loan: Loan | null };

const personColumns = { id: user.id, name: user.name, image: user.image };
const openLoan = and(eq(loan.bookId, book.id), isNull(loan.returnedAt));

// ---- Quem pode o quê ----
// Família: vê tudo, empresta e dá baixa nos livros uns dos outros.
// Amigos: veem quais livros existem e se estão disponíveis, nunca com quem estão.
// Só o dono edita ou apaga um livro.

export async function getFamily(db: Db, userId: string) {
  const [row] = await db
    .select({ id: family.id, name: family.name })
    .from(familyMember)
    .innerJoin(family, eq(family.id, familyMember.familyId))
    .where(eq(familyMember.userId, userId));
  if (!row) return null;
  const members = await db
    .select(personColumns)
    .from(familyMember)
    .innerJoin(user, eq(user.id, familyMember.userId))
    .where(eq(familyMember.familyId, row.id))
    .orderBy(asc(user.name));
  return { ...row, members };
}

export async function getFriends(db: Db, userId: string): Promise<Person[]> {
  return db
    .select(personColumns)
    .from(friendship)
    .innerJoin(
      user,
      eq(user.id, sql`case when ${friendship.userA} = ${userId} then ${friendship.userB} else ${friendship.userA} end`),
    )
    .where(or(eq(friendship.userA, userId), eq(friendship.userB, userId)))
    .orderBy(asc(user.name));
}

/** Família e amigos juntos, sem repetir: para quem dá para emprestar pela conta. */
export async function getContacts(db: Db, userId: string): Promise<Person[]> {
  const [fam, friends] = await Promise.all([getFamily(db, userId), getFriends(db, userId)]);
  const all = new Map([...(fam?.members ?? []), ...friends].map((p) => [p.id, p]));
  all.delete(userId);
  return [...all.values()];
}

/** O próprio usuário mais os membros da família dele. */
async function householdIds(db: Db, userId: string): Promise<string[]> {
  const fam = await getFamily(db, userId);
  return fam ? fam.members.map((m) => m.id) : [userId];
}

// ---- Livros ----

export async function getShelf(db: Db, userId: string): Promise<ShelfBook[]> {
  const rows = await db
    .select({ book, loan, ownerName: user.name })
    .from(book)
    .innerJoin(user, eq(user.id, book.ownerId))
    .leftJoin(loan, openLoan)
    .where(inArray(book.ownerId, await householdIds(db, userId)))
    .orderBy(asc(sql`lower(${book.title})`), asc(book.id));
  return rows.map((r) => ({ ...r.book, ownerName: r.ownerName, loan: r.loan }));
}

export async function getFriendShelf(db: Db, userId: string, friendId: string) {
  const friend = (await getFriends(db, userId)).find((f) => f.id === friendId);
  if (!friend) return null;
  const books = await db
    .select({
      id: book.id,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      lent: sql<boolean>`${loan.id} is not null`,
    })
    .from(book)
    .leftJoin(loan, openLoan)
    .where(eq(book.ownerId, friendId))
    .orderBy(asc(sql`lower(${book.title})`), asc(book.id));
  return { friend, books };
}

const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export async function getBook(db: Db, userId: string, bookId: string) {
  if (!isUuid(bookId)) return null;
  const [row] = await db
    .select({ book, ownerName: user.name })
    .from(book)
    .innerJoin(user, eq(user.id, book.ownerId))
    .where(and(eq(book.id, bookId), inArray(book.ownerId, await householdIds(db, userId))));
  if (!row) return null;
  const loans = await db.select().from(loan).where(eq(loan.bookId, bookId)).orderBy(desc(loan.lentAt));
  return {
    ...row.book,
    ownerName: row.ownerName,
    isMine: row.book.ownerId === userId,
    loan: loans.find((l) => !l.returnedAt) ?? null,
    history: loans.filter((l) => l.returnedAt),
  };
}

const clean = (value: string | null | undefined, max: number) =>
  (value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

/** Só aceita capa por https; o resto vira "sem capa". */
const cleanUrl = (value: string | null | undefined) =>
  value && /^https:\/\/\S{1,500}$/.test(value) ? value : null;

function bookValues(input: NewBook) {
  const title = clean(input.title, 300);
  if (!title) throw new UserError("O livro precisa de um título.");
  return {
    title,
    author: clean(input.author, 300),
    isbn: clean(input.isbn, 20).replace(/[^0-9Xx]/g, "") || null,
    coverUrl: cleanUrl(input.coverUrl),
  };
}

export async function addBooks(db: Db, userId: string, inputs: NewBook[]) {
  if (inputs.length === 0) throw new UserError("Escolha pelo menos um livro.");
  if (inputs.length > 200) throw new UserError("Adicione no máximo 200 livros por vez.");
  return db
    .insert(book)
    .values(inputs.map((i) => ({ ...bookValues(i), ownerId: userId })))
    .returning({ id: book.id });
}

export async function updateBook(
  db: Db,
  userId: string,
  bookId: string,
  input: { title: string; author: string; notes: string },
) {
  const { title, author } = bookValues(input);
  const updated = await db
    .update(book)
    .set({ title, author, notes: input.notes.trim().slice(0, 2000) })
    .where(and(eq(book.id, bookId), eq(book.ownerId, userId)))
    .returning({ id: book.id });
  if (!updated.length) throw new UserError("Só o dono pode editar este livro.");
}

export async function deleteBook(db: Db, userId: string, bookId: string) {
  const deleted = await db
    .delete(book)
    .where(and(eq(book.id, bookId), eq(book.ownerId, userId)))
    .returning({ id: book.id });
  if (!deleted.length) throw new UserError("Só o dono pode apagar este livro.");
}

// ---- Empréstimos ----

export type LoanInput = {
  borrowerId?: string;
  borrowerName?: string;
  contact?: string;
  address?: string;
  dueOn?: string;
};

export async function lendBook(db: Db, userId: string, bookId: string, input: LoanInput) {
  const target = await getBook(db, userId, bookId);
  if (!target) throw new UserError("Livro não encontrado.");
  if (target.loan) throw new UserError(`Este livro já está com ${target.loan.borrowerName}.`);

  let borrowerId: string | null = null;
  let borrowerName = clean(input.borrowerName, 120);
  if (input.borrowerId) {
    const person = (await getContacts(db, userId)).find((c) => c.id === input.borrowerId);
    if (!person) throw new UserError("Essa pessoa não está nos seus amigos nem na sua família.");
    if (person.id === target.ownerId) throw new UserError("Este livro já é dessa pessoa.");
    borrowerId = person.id;
    borrowerName = person.name;
  }
  if (!borrowerName) throw new UserError("Diga com quem o livro vai ficar.");

  const dueOn = input.dueOn || null;
  if (dueOn && (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || Number.isNaN(Date.parse(dueOn))))
    throw new UserError("Data de devolução inválida.");

  // O índice único garante um empréstimo aberto por livro, mesmo com dois toques juntos.
  const created = await db
    .insert(loan)
    .values({
      bookId,
      borrowerId,
      borrowerName,
      contact: clean(input.contact, 120),
      address: clean(input.address, 300),
      dueOn,
    })
    .onConflictDoNothing()
    .returning({ id: loan.id });
  if (!created.length) throw new UserError("Este livro acabou de ser emprestado.");
}

export async function returnBook(db: Db, userId: string, bookId: string) {
  if (!(await getBook(db, userId, bookId))) throw new UserError("Livro não encontrado.");
  await db
    .update(loan)
    .set({ returnedAt: new Date() })
    .where(and(eq(loan.bookId, bookId), isNull(loan.returnedAt)));
}

/** Livros de outras pessoas que estão comigo. */
export async function getBorrowed(db: Db, userId: string) {
  return db
    .select({
      id: book.id,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      ownerName: user.name,
      lentAt: loan.lentAt,
      dueOn: loan.dueOn,
    })
    .from(loan)
    .innerJoin(book, eq(book.id, loan.bookId))
    .innerJoin(user, eq(user.id, book.ownerId))
    .where(and(eq(loan.borrowerId, userId), isNull(loan.returnedAt)))
    .orderBy(asc(loan.lentAt));
}

// ---- Família, amigos e convites ----

export async function createFamily(db: Db, userId: string, name: string) {
  const familyName = clean(name, 80);
  if (!familyName) throw new UserError("Dê um nome para a família.");
  await db.transaction(async (tx) => {
    const [created] = await tx.insert(family).values({ name: familyName }).returning({ id: family.id });
    const joined = await tx
      .insert(familyMember)
      .values({ userId, familyId: created!.id })
      .onConflictDoNothing()
      .returning({ userId: familyMember.userId });
    if (!joined.length) throw new UserError("Você já está em uma família.");
  });
}

export async function leaveFamily(db: Db, userId: string) {
  await db.transaction(async (tx) => {
    const [left] = await tx
      .delete(familyMember)
      .where(eq(familyMember.userId, userId))
      .returning({ familyId: familyMember.familyId });
    if (!left) return;
    // Os convites de quem saiu param de valer para esta família.
    await tx.delete(invite).where(and(eq(invite.fromUserId, userId), eq(invite.familyId, left.familyId)));
    const rest = await tx.select().from(familyMember).where(eq(familyMember.familyId, left.familyId)).limit(1);
    if (!rest.length) await tx.delete(family).where(eq(family.id, left.familyId));
  });
}

const pair = (a: string, b: string) => (a < b ? { userA: a, userB: b } : { userA: b, userB: a });

export async function removeFriend(db: Db, userId: string, friendId: string) {
  const { userA, userB } = pair(userId, friendId);
  await db.delete(friendship).where(and(eq(friendship.userA, userA), eq(friendship.userB, userB)));
}

const INVITE_DAYS = 7;

export async function createInvite(db: Db, userId: string, kind: "amigo" | "familia") {
  let familyId: string | null = null;
  if (kind === "familia") {
    const fam = await getFamily(db, userId);
    if (!fam) throw new UserError("Crie a família antes de convidar.");
    familyId = fam.id;
  }
  const code = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");
  await db.insert(invite).values({
    code,
    fromUserId: userId,
    familyId,
    expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
  });
  return code;
}

export async function getInvite(db: Db, code: string) {
  const [row] = await db
    .select({ code: invite.code, fromId: user.id, fromName: user.name, familyId: invite.familyId, familyName: family.name })
    .from(invite)
    .innerJoin(user, eq(user.id, invite.fromUserId))
    .leftJoin(family, eq(family.id, invite.familyId))
    .where(and(eq(invite.code, code), gt(invite.expiresAt, new Date())));
  return row ?? null;
}

/** Cada link vale para uma pessoa: é apagado quando alguém aceita. */
export async function acceptInvite(db: Db, userId: string, code: string) {
  const found = await getInvite(db, code);
  if (!found) throw new UserError("Este convite venceu ou já foi usado.");
  if (found.fromId === userId) throw new UserError("Este convite é seu. Mande o link para outra pessoa.");
  await db.transaction(async (tx) => {
    const used = await tx.delete(invite).where(eq(invite.code, code)).returning({ code: invite.code });
    if (!used.length) throw new UserError("Este convite venceu ou já foi usado.");
    if (found.familyId) {
      const joined = await tx
        .insert(familyMember)
        .values({ userId, familyId: found.familyId })
        .onConflictDoNothing()
        .returning({ userId: familyMember.userId });
      if (!joined.length) throw new UserError("Você já está em uma família. Saia dela antes de entrar em outra.");
    } else {
      await tx.insert(friendship).values(pair(userId, found.fromId)).onConflictDoNothing();
    }
  });
}

// ---- Limite de fotos ----

export const SCANS_PER_DAY = 10;

/** Reserva uma leitura de foto. Conta antes de chamar a IA, para não passar do limite. */
export async function reserveScan(db: Db, userId: string, day = new Date().toISOString().slice(0, 10)) {
  const rows = await db
    .insert(scanUsage)
    .values({ userId, day, count: 1 })
    .onConflictDoUpdate({
      target: [scanUsage.userId, scanUsage.day],
      set: { count: sql`${scanUsage.count} + 1` },
      setWhere: sql`${scanUsage.count} < ${SCANS_PER_DAY}`,
    })
    .returning({ count: scanUsage.count });
  if (!rows.length) throw new UserError(`Você já leu ${SCANS_PER_DAY} fotos hoje. Tente de novo amanhã.`);
}
