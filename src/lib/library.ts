import { and, asc, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { book, family, familyInvite, familyMember, friendship, house, invite, loan, person, user } from "@/db/schema";
import { cleanCoverUrl } from "./covers";
import { cleanGenre, cleanThemes } from "./genres";

/** Erro com texto pronto para mostrar na tela. */
export class UserError extends Error {}

export type Book = typeof book.$inferSelect;
export type Loan = typeof loan.$inferSelect;
export type Person = { id: string; name: string; image: string | null };
export type NewBook = {
  title: string;
  author?: string;
  isbn?: string | null;
  coverUrl?: string | null;
  genre?: string;
  themes?: string[];
};
export const PRIVACY = ["aberto", "bloqueado", "escondido"] as const;
export type ShelfBook = Book & { ownerName: string; loan: (Loan & { outside: boolean }) | null };

const personColumns = { id: user.id, name: user.name, image: user.image };
const openLoan = and(eq(loan.bookId, book.id), isNull(loan.returnedAt));

// ---- Quem pode o quê ----
// Família: vê tudo, empresta e dá baixa nos livros uns dos outros.
// Amigos: veem quais livros existem e se estão disponíveis, nunca com quem estão.
// Só o dono edita ou apaga um livro.
// Livro bloqueado só o dono empresta; livro escondido só o dono vê.

/** Os livros da casa que a pessoa pode ver. */
export const visibleTo = (userId: string, household: string[]) =>
  and(inArray(book.ownerId, household), or(eq(book.ownerId, userId), ne(book.privacy, "escondido")));

export async function getFamily(db: Db, userId: string) {
  const [row] = await db
    .select({ id: family.id, name: family.name })
    .from(familyMember)
    .innerJoin(family, eq(family.id, familyMember.familyId))
    .where(eq(familyMember.userId, userId));
  if (!row) return null;
  const [members, houses] = await Promise.all([
    db
      .select({ ...personColumns, houseId: familyMember.houseId })
      .from(familyMember)
      .innerJoin(user, eq(user.id, familyMember.userId))
      .where(eq(familyMember.familyId, row.id))
      .orderBy(asc(user.name)),
    db
      .select({ id: house.id, name: house.name, address: house.address })
      .from(house)
      .where(eq(house.familyId, row.id))
      .orderBy(asc(house.createdAt)),
  ]);
  return { ...row, members, houses };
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

/** Quem divide a estante comigo e as casas de todos. Sem família, sou só eu e a minha casa. */
export async function getHousehold(db: Db, userId: string) {
  const fam = await getFamily(db, userId);
  if (fam) return { members: fam.members, houses: fam.houses };
  const [[me], houses] = await Promise.all([
    db.select(personColumns).from(user).where(eq(user.id, userId)),
    db.select({ id: house.id, name: house.name, address: house.address }).from(house).where(eq(house.ownerId, userId)),
  ]);
  return { members: me ? [{ ...me, houseId: houses[0]?.id ?? null }] : [], houses };
}

export async function householdIds(db: Db, userId: string): Promise<string[]> {
  const fam = await getFamily(db, userId);
  return fam ? fam.members.map((m) => m.id) : [userId];
}

// ---- Livros ----

export async function getShelf(db: Db, userId: string): Promise<ShelfBook[]> {
  const household = await householdIds(db, userId);
  const rows = await db
    .select({ book, loan, ownerName: user.name, inFamily: person.inFamily })
    .from(book)
    .innerJoin(user, eq(user.id, book.ownerId))
    .leftJoin(loan, openLoan)
    .leftJoin(person, eq(person.id, loan.personId))
    .where(visibleTo(userId, household))
    .orderBy(asc(sql`lower(${book.title})`), asc(book.id));
  return rows.map((r) => ({
    ...r.book,
    ownerName: r.ownerName,
    loan: r.loan && {
      ...r.loan,
      outside: r.loan.borrowerId ? !household.includes(r.loan.borrowerId) : !r.inFamily,
    },
  }));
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
    .where(and(eq(book.ownerId, friendId), ne(book.privacy, "escondido")))
    .orderBy(asc(sql`lower(${book.title})`), asc(book.id));
  return { friend, books };
}

export const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export async function getBook(db: Db, userId: string, bookId: string) {
  if (!isUuid(bookId)) return null;
  const [row] = await db
    .select({ book, ownerName: user.name })
    .from(book)
    .innerJoin(user, eq(user.id, book.ownerId))
    .where(and(eq(book.id, bookId), visibleTo(userId, await householdIds(db, userId))));
  if (!row) return null;
  const { members, houses } = await getHousehold(db, userId);
  const home = (id: string | null | undefined) => houses.find((h) => h.id === id);
  const rows = await db
    .select({ loan, person })
    .from(loan)
    .leftJoin(person, eq(person.id, loan.personId))
    .where(eq(loan.bookId, bookId))
    .orderBy(desc(loan.lentAt));
  // Contato e endereço vêm do cadastro atual da pessoa, quando ele existe, e da casa dela.
  const loans = rows.map((r) => {
    const house = home(r.person ? r.person.houseId : members.find((m) => m.id === r.loan.borrowerId)?.houseId);
    return {
      ...r.loan,
      contact: r.person ? r.person.contact : r.loan.contact,
      address: (r.person ? r.person.address : r.loan.address) || house?.address || "",
      house: house?.name ?? null,
    };
  });
  return {
    ...row.book,
    ownerName: row.ownerName,
    isMine: row.book.ownerId === userId,
    house: home(members.find((m) => m.id === row.book.ownerId)?.houseId)?.name ?? null,
    loan: loans.find((l) => !l.returnedAt) ?? null,
    history: loans.filter((l) => l.returnedAt),
  };
}

export const clean = (value: string | null | undefined, max: number) =>
  (value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

function bookValues(input: NewBook) {
  const title = clean(input.title, 300);
  if (!title) throw new UserError("O livro precisa de um título.");
  return {
    title,
    author: clean(input.author, 300),
    isbn: clean(input.isbn, 20).replace(/[^0-9Xx]/g, "") || null,
    coverUrl: cleanCoverUrl(input.coverUrl),
    genre: cleanGenre(input.genre),
    themes: cleanThemes(input.themes),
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

type BookEdit = { title: string; author: string; notes: string; genre: string; themes: string[] };

export async function updateBook(db: Db, userId: string, bookId: string, input: BookEdit) {
  const { title, author, genre, themes } = bookValues(input);
  // Título ou autor corrigido: vale procurar de novo o que estiver faltando.
  const unlessRenamed = (column: AnyPgColumn) =>
    sql`case when ${book.title} = ${title} and ${book.author} = ${author} then ${column} end`;
  const updated = await db
    .update(book)
    .set({
      title,
      author,
      notes: input.notes.trim().slice(0, 2000),
      genre,
      themes,
      coverCheckedAt: unlessRenamed(book.coverCheckedAt),
      genreCheckedAt: unlessRenamed(book.genreCheckedAt),
    })
    .where(and(eq(book.id, bookId), eq(book.ownerId, userId)))
    .returning({ id: book.id });
  if (!updated.length) throw new UserError("Só o dono pode editar este livro.");
}

export async function setPrivacy(db: Db, userId: string, bookId: string, privacy: string) {
  const value = PRIVACY.find((p) => p === privacy);
  if (!value) throw new UserError("Escolha quem pode ver o livro.");
  const updated = isUuid(bookId)
    ? await db
        .update(book)
        .set({ privacy: value })
        .where(and(eq(book.id, bookId), eq(book.ownerId, userId)))
        .returning({ id: book.id })
    : [];
  if (!updated.length) throw new UserError("Só o dono pode mudar isso.");
}

export async function deleteBook(db: Db, userId: string, bookId: string) {
  const deleted = await db
    .delete(book)
    .where(and(eq(book.id, bookId), eq(book.ownerId, userId)))
    .returning({ id: book.id });
  if (!deleted.length) throw new UserError("Só o dono pode apagar este livro.");
}

// ---- Empréstimos ----

export type PersonInput = { name: string; contact?: string; address?: string; inFamily?: boolean; houseId?: string };

export type LoanInput = {
  /** "user:<id>" para quem tem conta, "person:<id>" para quem foi cadastrado, "new" para cadastrar agora. */
  borrower: string;
  newPerson?: PersonInput;
  dueOn?: string;
};

export function personValues(input: PersonInput) {
  const name = clean(input.name, 120);
  if (!name) throw new UserError("Diga o nome da pessoa.");
  return {
    name,
    contact: clean(input.contact, 120),
    address: clean(input.address, 300),
    inFamily: Boolean(input.inFamily),
  };
}

/** Pessoas sem conta cadastradas por mim ou pela minha família. */
export async function getPeople(db: Db, userId: string) {
  return db
    .select()
    .from(person)
    .where(inArray(person.ownerId, await householdIds(db, userId)))
    .orderBy(asc(sql`lower(${person.name})`));
}

/** Os campos da pessoa, com a casa só se ela for da minha família. */
async function personRow(db: Db, userId: string, input: PersonInput) {
  const values = personValues(input);
  return { ...values, houseId: values.inFamily ? await checkHouse(db, userId, input.houseId) : null };
}

/** Opções para "quem pegou", em grupos: cada casa da família, amigos e outras pessoas. */
export async function getBorrowers(db: Db, userId: string, bookOwnerId: string) {
  const [{ members, houses }, friends, people] = await Promise.all([
    getHousehold(db, userId),
    getFriends(db, userId),
    getPeople(db, userId),
  ]);
  const memberIds = new Set(members.map((m) => m.id));
  const account = (p: Person) => ({ value: `user:${p.id}`, name: p.id === userId ? `${p.name} (eu)` : p.name });
  const saved = (p: { id: string; name: string }) => ({ value: `person:${p.id}`, name: p.name });
  const relatives = (houseId: string | null) => [
    ...members.filter((m) => m.id !== bookOwnerId && m.houseId === houseId).map(account),
    ...people.filter((p) => p.inFamily && p.houseId === houseId).map(saved),
  ];
  return [
    ...houses.map((h) => ({ label: h.name, options: relatives(h.id) })),
    { label: houses.length ? "Família, sem casa definida" : "Família", options: relatives(null) },
    { label: "Amigos", options: friends.filter((f) => f.id !== bookOwnerId && !memberIds.has(f.id)).map(account) },
    { label: "Outras pessoas", options: people.filter((p) => !p.inFamily).map(saved) },
  ].filter((g) => g.options.length > 0);
}

export async function lendBook(db: Db, userId: string, bookId: string, input: LoanInput) {
  const target = await getBook(db, userId, bookId);
  if (!target) throw new UserError("Livro não encontrado.");
  if (target.privacy === "bloqueado" && !target.isMine)
    throw new UserError(`${target.ownerName} bloqueou este livro. Só o dono pode emprestar.`);
  if (target.loan) throw new UserError(`Este livro já está com ${target.loan.borrowerName}.`);

  const dueOn = input.dueOn || null;
  if (dueOn && (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || Number.isNaN(Date.parse(dueOn))))
    throw new UserError("Data de devolução inválida.");

  const separator = input.borrower.indexOf(":");
  const kind = separator < 0 ? input.borrower : input.borrower.slice(0, separator);
  const id = separator < 0 ? "" : input.borrower.slice(separator + 1);
  const people = await getPeople(db, userId);
  const newPerson = kind === "new" ? await personRow(db, userId, input.newPerson ?? { name: "" }) : null;
  const accounts = [...((await getFamily(db, userId))?.members ?? []), ...(await getFriends(db, userId))];

  await db.transaction(async (tx) => {
    let who: { borrowerId?: string; personId?: string; borrowerName: string; contact?: string; address?: string };
    if (kind === "user") {
      const found = accounts.find((a) => a.id === id);
      if (!found) throw new UserError("Essa pessoa não está nos seus amigos nem na sua família.");
      if (found.id === target.ownerId) throw new UserError("Este livro já é dessa pessoa.");
      who = { borrowerId: found.id, borrowerName: found.name };
    } else if (kind === "person" || kind === "new") {
      let found = people.find((p) => p.id === id);
      if (newPerson) {
        // Quem já está cadastrado com o mesmo nome não é duplicado.
        found = people.find((p) => p.name.toLowerCase() === newPerson.name.toLowerCase());
        found ??= (await tx.insert(person).values({ ...newPerson, ownerId: userId }).returning())[0];
      }
      if (!found) throw new UserError("Essa pessoa não está mais cadastrada.");
      who = { personId: found.id, borrowerName: found.name, contact: found.contact, address: found.address };
    } else {
      throw new UserError("Escolha quem pegou o livro.");
    }

    // O índice único garante um empréstimo aberto por livro, mesmo com dois toques juntos.
    const created = await tx
      .insert(loan)
      .values({ bookId, dueOn, ...who })
      .onConflictDoNothing()
      .returning({ id: loan.id });
    if (!created.length) throw new UserError("Este livro acabou de ser emprestado.");
  });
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

/** Tudo que já saiu e voltou: livros da casa e livros que eu peguei. */
export async function getHistory(db: Db, userId: string) {
  return db
    .select({
      id: loan.id,
      bookId: book.id,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      ownerId: book.ownerId,
      ownerName: user.name,
      borrowerId: loan.borrowerId,
      personId: loan.personId,
      borrowerName: loan.borrowerName,
      lentAt: loan.lentAt,
      returnedAt: loan.returnedAt,
    })
    .from(loan)
    .innerJoin(book, eq(book.id, loan.bookId))
    .innerJoin(user, eq(user.id, book.ownerId))
    .where(or(visibleTo(userId, await householdIds(db, userId)), eq(loan.borrowerId, userId)))
    .orderBy(desc(loan.lentAt))
    .limit(500);
}

// ---- Pessoas sem conta ----

export async function addPerson(db: Db, userId: string, input: PersonInput) {
  await db.insert(person).values({ ...(await personRow(db, userId, input)), ownerId: userId });
}

const personAccess = async (db: Db, userId: string, personId: string) =>
  and(eq(person.id, personId), inArray(person.ownerId, await householdIds(db, userId)));

export async function updatePerson(db: Db, userId: string, personId: string, input: PersonInput) {
  const updated = isUuid(personId)
    ? await db
        .update(person)
        .set(await personRow(db, userId, input))
        .where(await personAccess(db, userId, personId))
        .returning({ id: person.id })
    : [];
  if (!updated.length) throw new UserError("Pessoa não encontrada.");
}

/** O histórico continua com o nome da pessoa. */
export async function deletePerson(db: Db, userId: string, personId: string) {
  if (isUuid(personId)) await db.delete(person).where(await personAccess(db, userId, personId));
}

// ---- Capas ----

export async function setCover(db: Db, userId: string, bookId: string, url: string | null) {
  const coverUrl = cleanCoverUrl(url);
  if (url && !coverUrl) throw new UserError("Essa capa não pode ser usada.");
  const updated = isUuid(bookId)
    ? await db
        .update(book)
        .set({ coverUrl, coverCheckedAt: new Date() })
        .where(and(eq(book.id, bookId), eq(book.ownerId, userId)))
        .returning({ id: book.id })
    : [];
  if (!updated.length) throw new UserError("Só o dono pode trocar a capa.");
}

const needsCover = and(isNull(book.coverUrl), isNull(book.coverCheckedAt));
const needsGenre = and(eq(book.genre, ""), isNull(book.genreCheckedAt));

/** Meus livros sem capa ou sem gênero que ainda não foram procurados. */
export async function booksMissingInfo(db: Db, userId: string) {
  return db
    .select({ id: book.id, title: book.title, author: book.author })
    .from(book)
    .where(and(eq(book.ownerId, userId), or(needsCover, needsGenre)))
    .orderBy(asc(sql`lower(${book.title})`));
}

/** Preenche só o que falta: o que a pessoa escolheu não é trocado. */
export async function fillInfo(
  db: Db,
  userId: string,
  bookId: string,
  info: { coverUrl: string | null; genre: string; themes: string[] },
) {
  const mine = and(eq(book.id, bookId), eq(book.ownerId, userId));
  const now = new Date();
  await db
    .update(book)
    .set({ coverUrl: cleanCoverUrl(info.coverUrl), coverCheckedAt: now })
    .where(and(mine, needsCover));
  await db
    .update(book)
    .set({ genre: cleanGenre(info.genre), themes: cleanThemes(info.themes), genreCheckedAt: now })
    .where(and(mine, needsGenre));
}

// ---- Família, amigos e convites ----

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Entra na família levando a própria casa. */
async function joinFamily(tx: Tx, userId: string, familyId: string) {
  const [mine] = await tx
    .update(house)
    .set({ familyId, ownerId: null })
    .where(eq(house.ownerId, userId))
    .returning({ id: house.id });
  const joined = await tx
    .insert(familyMember)
    .values({ userId, familyId, houseId: mine?.id })
    .onConflictDoNothing()
    .returning({ userId: familyMember.userId });
  if (!joined.length) throw new UserError("Você já está em uma família. Saia dela antes de entrar em outra.");
}

export async function createFamily(db: Db, userId: string, name: string) {
  const familyName = clean(name, 80);
  if (!familyName) throw new UserError("Dê um nome para a família.");
  await db.transaction(async (tx) => {
    const [created] = await tx.insert(family).values({ name: familyName }).returning({ id: family.id });
    await joinFamily(tx, userId, created!.id);
  });
}

export async function renameFamily(db: Db, userId: string, name: string) {
  const familyName = clean(name, 80);
  if (!familyName) throw new UserError("Dê um nome para a família.");
  const fam = await getFamily(db, userId);
  if (!fam) throw new UserError("Você não está em uma família.");
  await db.update(family).set({ name: familyName }).where(eq(family.id, fam.id));
}

/** Quem sai leva a própria casa e as pessoas que cadastrou. */
export async function leaveFamily(db: Db, userId: string) {
  await db.transaction(async (tx) => {
    const [left] = await tx
      .delete(familyMember)
      .where(eq(familyMember.userId, userId))
      .returning({ familyId: familyMember.familyId, houseId: familyMember.houseId });
    if (!left) return;
    // Os convites de quem saiu param de valer para esta família.
    await tx.delete(invite).where(and(eq(invite.fromUserId, userId), eq(invite.familyId, left.familyId)));
    await tx
      .delete(familyInvite)
      .where(and(eq(familyInvite.fromUserId, userId), eq(familyInvite.familyId, left.familyId)));

    const rest = await tx.select().from(familyMember).where(eq(familyMember.familyId, left.familyId));
    const people = await tx
      .select({ id: person.id, ownerId: person.ownerId, address: person.address, houseId: person.houseId, home: house.address })
      .from(person)
      .innerJoin(house, eq(house.id, person.houseId))
      .where(eq(house.familyId, left.familyId));

    // Se mais alguém com conta mora lá, a casa fica com a família e eu levo uma cópia.
    let myHouse: string | null = null;
    if (left.houseId && rest.some((m) => m.houseId === left.houseId)) {
      const [home] = await tx.select().from(house).where(eq(house.id, left.houseId));
      const values = { name: home!.name, address: home!.address, ownerId: userId };
      myHouse = (await tx.insert(house).values(values).returning({ id: house.id }))[0]!.id;
    } else if (left.houseId) {
      myHouse = left.houseId;
      await tx.update(house).set({ familyId: null, ownerId: userId }).where(eq(house.id, left.houseId));
    }

    // Pessoa que se separou da casa onde morava guarda o endereço dela.
    for (const p of people) {
      const isMine = p.ownerId === userId;
      const livedWithMe = p.houseId === left.houseId;
      if (!isMine && !(livedWithMe && myHouse === left.houseId)) continue;
      await tx
        .update(person)
        .set(isMine && livedWithMe ? { houseId: myHouse } : { houseId: null, address: p.address || p.home })
        .where(eq(person.id, p.id));
    }
    if (!rest.length) await tx.delete(family).where(eq(family.id, left.familyId));
  });
}

// ---- Convite pelo e-mail ----

/** Só para quem já tem conta: o aviso fica na conta da pessoa até ela responder. */
export async function inviteByEmail(db: Db, userId: string, email: string) {
  const fam = await getFamily(db, userId);
  if (!fam) throw new UserError("Crie a família antes de convidar.");
  const address = clean(email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(address)) throw new UserError("Confira o e-mail digitado.");
  const [found] = await db.select({ id: user.id }).from(user).where(eq(sql`lower(${user.email})`, address));
  if (!found) throw new UserError("Ninguém tem conta com esse e-mail ainda. Mande o link de convite para a pessoa.");
  if (fam.members.some((m) => m.id === found.id)) throw new UserError("Essa pessoa já está na família.");
  await db.insert(familyInvite).values({ familyId: fam.id, fromUserId: userId, toUserId: found.id }).onConflictDoNothing();
}

/** Convites que a minha família mandou e ninguém respondeu ainda. */
export async function getSentInvites(db: Db, familyId: string) {
  return db
    .select({ id: familyInvite.id, email: user.email })
    .from(familyInvite)
    .innerJoin(user, eq(user.id, familyInvite.toUserId))
    .where(eq(familyInvite.familyId, familyId))
    .orderBy(asc(familyInvite.createdAt));
}

export async function cancelFamilyInvite(db: Db, userId: string, inviteId: string) {
  const fam = await getFamily(db, userId);
  if (fam && isUuid(inviteId))
    await db.delete(familyInvite).where(and(eq(familyInvite.id, inviteId), eq(familyInvite.familyId, fam.id)));
}

/** Os avisos de quem recebeu. */
export async function getFamilyInvites(db: Db, userId: string) {
  return db
    .select({ id: familyInvite.id, familyName: family.name, fromName: user.name, fromEmail: user.email })
    .from(familyInvite)
    .innerJoin(family, eq(family.id, familyInvite.familyId))
    .innerJoin(user, eq(user.id, familyInvite.fromUserId))
    .where(eq(familyInvite.toUserId, userId))
    .orderBy(asc(familyInvite.createdAt));
}

export async function answerFamilyInvite(db: Db, userId: string, inviteId: string, accept: boolean) {
  await db.transaction(async (tx) => {
    const [found] = isUuid(inviteId)
      ? await tx
          .delete(familyInvite)
          .where(and(eq(familyInvite.id, inviteId), eq(familyInvite.toUserId, userId)))
          .returning({ familyId: familyInvite.familyId })
      : [];
    if (!found && accept) throw new UserError("Este convite foi cancelado.");
    if (found && accept) await joinFamily(tx, userId, found.familyId);
  });
}

// ---- Casas ----

/** Vazio é "sem casa". Uma casa de outra família não vale. */
async function checkHouse(db: Db, userId: string, houseId: string | undefined) {
  if (!houseId) return null;
  const { houses } = await getHousehold(db, userId);
  if (!houses.some((h) => h.id === houseId)) throw new UserError("Essa casa não é da sua família.");
  return houseId;
}

function houseValues(input: { name: string; address: string }) {
  const name = clean(input.name, 80);
  if (!name) throw new UserError("Dê um nome para a casa.");
  return { name, address: clean(input.address, 300) };
}

export async function addHouse(db: Db, userId: string, input: { name: string; address: string }) {
  const fam = await getFamily(db, userId);
  if (!fam) throw new UserError("Crie a família antes de cadastrar as casas.");
  await db.insert(house).values({ ...houseValues(input), familyId: fam.id });
}

/** Diz onde eu moro: uma casa que já existe ou uma nova. */
export async function setMyHouse(db: Db, userId: string, houseId: string, input: { name: string; address: string }) {
  if (houseId) return setMemberHouse(db, userId, userId, houseId);
  const values = houseValues(input);
  const fam = await getFamily(db, userId);
  await db.transaction(async (tx) => {
    if (!fam) return void (await tx.insert(house).values({ ...values, ownerId: userId }).onConflictDoNothing());
    const [created] = await tx.insert(house).values({ ...values, familyId: fam.id }).returning({ id: house.id });
    await tx.update(familyMember).set({ houseId: created!.id }).where(eq(familyMember.userId, userId));
  });
}

export async function getMyHouse(db: Db, userId: string) {
  const { members, houses } = await getHousehold(db, userId);
  const id = members.find((m) => m.id === userId)?.houseId;
  return houses.find((h) => h.id === id) ?? null;
}

export async function updateHouse(db: Db, userId: string, houseId: string, input: { name: string; address: string }) {
  const id = await checkHouse(db, userId, houseId);
  if (id) await db.update(house).set(houseValues(input)).where(eq(house.id, id));
}

/** Quem morava nela continua na família, sem casa definida. */
export async function deleteHouse(db: Db, userId: string, houseId: string) {
  const id = await checkHouse(db, userId, houseId);
  if (id) await db.delete(house).where(eq(house.id, id));
}

/** Qualquer pessoa da família pode dizer em qual casa cada uma mora. */
export async function setMemberHouse(db: Db, userId: string, memberId: string, houseId: string) {
  const id = await checkHouse(db, userId, houseId);
  if (!(await householdIds(db, userId)).includes(memberId)) throw new UserError("Essa pessoa não está na sua família.");
  await db.update(familyMember).set({ houseId: id }).where(eq(familyMember.userId, memberId));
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
      await joinFamily(tx, userId, found.familyId);
    } else {
      await tx.insert(friendship).values(pair(userId, found.fromId)).onConflictDoNothing();
    }
  });
}
