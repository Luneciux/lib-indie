import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import {
  book,
  bookChange,
  bookQueue,
  coverPhoto,
  demoAccount,
  family,
  familyHouse,
  familyInvite,
  familyMember,
  familyRequest,
  friendRequest,
  friendship,
  house,
  houseInvite,
  houseRequest,
  invite,
  loan,
  loanRule,
  person,
  profile,
  resident,
  user,
} from "@/db/schema";
import { cache } from "react";
import { asIsbn, isRealIsbn } from "./book-search";
import { cleanCoverUrl, photoCover } from "./covers";
import { dueDay, RETURN_DAYS } from "./dates";
import { cleanGenre, cleanThemes } from "./genres";
import { editBook } from "./house-edits";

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
export type ShelfBook = Book & { ownerName: string; isMine: boolean; loan: (Loan & { outside: boolean }) | null };

const personColumns = { id: user.id, name: user.name, image: user.image };
const openLoan = and(eq(loan.bookId, book.id), isNull(loan.returnedAt));

// ---- Quem pode o quê ----
// Família: vê tudo, empresta e dá baixa nos livros uns dos outros. Quem está em duas famílias
// aparece nas duas, mas uma não vê os livros, as casas nem as pessoas da outra.
// Cada família tem um dono, que edita, apaga e dá admin. O admin convida, tira gente e cuida das casas (family-roles.ts).
// Quem entra em uma família pode não mostrar os livros nela.
// Amigos: veem quais livros existem e se estão disponíveis, nunca com quem estão.
// Quem mora com o dono edita e tira os livros dele, e o dono pode desfazer (house-edits.ts). Da família, mais ninguém.
// Em uma casa com livros de todos, cada morador vale como dono (ownedBy).
// Livro bloqueado só o dono empresta; livro escondido só o dono vê.
// Cada casa tem um responsável: ele edita a casa, decide quem mora nela e pode deixar um livro
// de quem mora com ele visível só para a casa (house-owner.ts).

export const sameHouse = (userId: string) =>
  sql`exists (select 1 from ${resident} mine join ${resident} theirs on theirs.house_id = mine.house_id where mine.user_id = ${userId} and theirs.user_id = ${book.ownerId})`;

/** Livro da casa: os moradores escolheram que os livros são de todos. O escondido continua de quem adicionou. */
export const ownedBy = (userId: string) =>
  or(
    eq(book.ownerId, userId),
    and(
      ne(book.privacy, "escondido"),
      sql`exists (select 1 from ${resident} mine join ${resident} theirs on theirs.house_id = mine.house_id join ${house} home on home.id = mine.house_id where mine.user_id = ${userId} and theirs.user_id = ${book.ownerId} and home.joint_books)`,
    ),
  );

/** Com quem cada pessoa divide os livros, ela inclusive: quem mora com ela em uma casa com livros de todos. Sem isso, só ela. */
export async function getCoOwners(db: Db, ids: string[]): Promise<Map<string, string[]>> {
  const theirs = alias(resident, "theirs");
  const rows = ids.length
    ? await db
        .select({ id: resident.userId, other: theirs.userId })
        .from(resident)
        .innerJoin(house, and(eq(house.id, resident.houseId), house.jointBooks))
        .innerJoin(theirs, eq(theirs.houseId, resident.houseId))
        .where(inArray(resident.userId, ids))
    : [];
  return new Map(ids.map((id) => [id, [...new Set([id, ...rows.filter((r) => r.id === id).map((r) => r.other)])]]));
}

/** De quem é o livro: a casa, quando os livros dela são de todos, ou quem adicionou. Só em consultas que juntam user. */
const ownerLabel = sql<string>`coalesce((select home.name from ${resident} lives join ${house} home on home.id = lives.house_id where lives.user_id = ${book.ownerId} and home.joint_books and ${book.privacy} <> 'escondido'), ${user.name})`;

/** Livro meu, ou de outra pessoa que não o escondeu de mim. */
export const notHiddenFrom = (userId: string) =>
  and(
    isNull(book.removedAt),
    or(eq(book.ownerId, userId), and(ne(book.privacy, "escondido"), or(eq(book.houseOnly, false), sameHouse(userId)))),
  );

/** Meu, de quem mora comigo ou de alguém que mostra os livros em uma família em que estamos. */
const sharedWith = (userId: string) =>
  or(
    eq(book.ownerId, userId),
    sameHouse(userId),
    sql`exists (select 1 from ${familyMember} mine join ${familyMember} theirs on theirs.family_id = mine.family_id where mine.user_id = ${userId} and theirs.user_id = ${book.ownerId} and theirs.shares_books)`,
  );

/** Os livros da casa que a pessoa pode ver. */
export const visibleTo = (userId: string, household: string[]) =>
  and(inArray(book.ownerId, household), sharedWith(userId), notHiddenFrom(userId));

const returnDays = sql<number>`coalesce(${loanRule.days}, ${RETURN_DAYS})`.mapWith(Number);
/** Empréstimo sem data volta no prazo de quem é dono do livro. */
const withDue = <T extends { dueOn: string | null; lentAt: Date }>(l: T, days: number): T => ({ ...l, dueOn: l.dueOn ?? dueDay(l.lentAt, days) });

const houseColumns = { id: house.id, name: house.name, address: house.address, jointBooks: house.jointBooks };

/** As famílias de que participo, da mais antiga para a mais nova, com quem está nelas e as casas. */
export const getFamilies = cache(async (db: Db, userId: string) => {
  const rows = await db
    .select({ id: family.id, name: family.name, city: family.city })
    .from(familyMember)
    .innerJoin(family, eq(family.id, familyMember.familyId))
    .where(eq(familyMember.userId, userId))
    .orderBy(asc(familyMember.joinedAt), asc(family.id));
  return withPeople(db, rows);
});

/** Junta a cada família quem está nela e as casas. Não confere permissão. */
export async function withPeople<T extends { id: string }>(db: Db, rows: T[]) {
  if (!rows.length) return [];
  const ids = rows.map((f) => f.id);
  const [members, houses] = await Promise.all([
    db
      .select({ familyId: familyMember.familyId, member: { ...personColumns, houseId: resident.houseId, ownsHouse: resident.isOwner, role: familyMember.role, sharesBooks: familyMember.sharesBooks } })
      .from(familyMember)
      .innerJoin(user, eq(user.id, familyMember.userId))
      .leftJoin(resident, eq(resident.userId, user.id))
      .where(inArray(familyMember.familyId, ids))
      .orderBy(asc(user.name)),
    db
      .select({ familyId: familyHouse.familyId, house: houseColumns })
      .from(familyHouse)
      .innerJoin(house, eq(house.id, familyHouse.houseId))
      .where(inArray(familyHouse.familyId, ids))
      .orderBy(asc(familyHouse.createdAt), asc(house.id)),
  ]);
  return rows.map((f) => ({
    ...f,
    members: members.filter((m) => m.familyId === f.id).map((m) => m.member),
    houses: houses.filter((h) => h.familyId === f.id).map((h) => h.house),
  }));
}

export type Family = Awaited<ReturnType<typeof getFamilies>>[number];

/** Uma das minhas famílias. Sem dizer qual, a primeira. */
export async function getFamily(db: Db, userId: string, familyId?: string): Promise<Family | null> {
  const families = await getFamilies(db, userId);
  return (familyId ? families.find((f) => f.id === familyId) : families[0]) ?? null;
}

/** Famílias e casas para os formulários de pessoa. Quem não tem família usa a própria casa. */
export const familyChoices = (families: Family[], houses: { id: string; name: string }[]) =>
  (families.length ? families : [{ id: "", name: "", houses }]).map((f) => ({
    id: f.id,
    name: f.name,
    houses: f.houses.map(({ id, name }) => ({ id, name })),
  }));

export async function requireFamily(db: Db, userId: string, familyId: string) {
  const found = await getFamily(db, userId, familyId || undefined);
  if (!found) throw new UserError(familyId ? "Você não está nessa família." : "Crie a família primeiro.");
  return found;
}

/** A família, se eu puder cuidar dela. */
export async function requireAdmin(db: Db, userId: string, familyId: string) {
  const fam = await requireFamily(db, userId, familyId);
  if (fam.members.find((m) => m.id === userId)?.role === "membro")
    throw new UserError(`Só o dono e os admins da família ${fam.name} podem fazer isso.`);
  return fam;
}

export async function requireOwner(db: Db, userId: string, familyId: string) {
  const fam = await requireFamily(db, userId, familyId);
  if (fam.members.find((m) => m.id === userId)?.role !== "dono") throw new UserError(`Só o dono da família ${fam.name} pode fazer isso.`);
  return fam;
}

export const getFriends = cache(async (db: Db, userId: string): Promise<Person[]> => {
  return db
    .select(personColumns)
    .from(friendship)
    .innerJoin(
      user,
      eq(user.id, sql`case when ${friendship.userA} = ${userId} then ${friendship.userB} else ${friendship.userA} end`),
    )
    .where(or(eq(friendship.userA, userId), eq(friendship.userB, userId)))
    .orderBy(asc(user.name));
});

const unique = <T extends { id: string }>(all: T[]) => [...new Map(all.map((x) => [x.id, x])).values()];

/** Todos com quem divido a estante, em qualquer família, e as casas deles. Sem família, sou só eu e a minha casa. */
export const getHousehold = cache(async (db: Db, userId: string) => {
  const [families, [me], mine] = await Promise.all([
    getFamilies(db, userId),
    db.select(personColumns).from(user).where(eq(user.id, userId)),
    db
      .select({ house: houseColumns, ownsHouse: resident.isOwner })
      .from(resident)
      .innerJoin(house, eq(house.id, resident.houseId))
      .where(eq(resident.userId, userId)),
  ]);
  const home = mine[0];
  return {
    families,
    /** O papel e se mostra os livros variam por família: aqui valem os de families. */
    members: unique<Omit<Family["members"][number], "role"> & { role: Family["members"][number]["role"] | null }>([
      ...(me ? [{ ...me, houseId: home?.house.id ?? null, ownsHouse: home?.ownsHouse ?? null, role: null, sharesBooks: true }] : []),
      ...families.flatMap((f) => f.members),
    ]),
    houses: unique([...(home ? [home.house] : []), ...families.flatMap((f) => f.houses)]),
  };
});

export const householdIds = cache(async (db: Db, userId: string): Promise<string[]> => {
  const mine = db.select({ id: familyMember.familyId }).from(familyMember).where(eq(familyMember.userId, userId));
  const rows = await db
    .selectDistinct({ id: familyMember.userId })
    .from(familyMember)
    .where(inArray(familyMember.familyId, mine));
  return [...new Set([userId, ...rows.map((r) => r.id)])];
});

// ---- Livros ----

export const getShelf = cache(async (db: Db, userId: string): Promise<ShelfBook[]> => {
  const [household, people] = await Promise.all([householdIds(db, userId), getPeople(db, userId)]);
  const relatives = new Set(people.filter((p) => p.inFamily).map((p) => p.id));
  const rows = await db
    .select({ book, loan, ownerName: ownerLabel, isMine: sql<boolean>`${ownedBy(userId)}`, days: returnDays })
    .from(book)
    .innerJoin(user, eq(user.id, book.ownerId))
    .leftJoin(loan, openLoan)
    .leftJoin(loanRule, eq(loanRule.userId, book.ownerId))
    .where(visibleTo(userId, household))
    .orderBy(asc(sql`lower(${book.title})`), asc(book.id));
  return rows.map((r) => ({
    ...r.book,
    ownerName: r.ownerName,
    isMine: r.isMine,
    loan: r.loan && {
      ...withDue(r.loan, r.days),
      outside: r.loan.borrowerId ? !household.includes(r.loan.borrowerId) : !relatives.has(r.loan.personId ?? ""),
    },
  }));
});

export const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export const getBook = cache(async (db: Db, userId: string, bookId: string) => {
  if (!isUuid(bookId)) return null;
  const [row] = await db
    .select({ book, ownerName: user.name, days: returnDays })
    .from(book)
    .innerJoin(user, eq(user.id, book.ownerId))
    .leftJoin(loanRule, eq(loanRule.userId, book.ownerId))
    .where(and(eq(book.id, bookId), visibleTo(userId, await householdIds(db, userId))));
  if (!row) return null;
  const [{ members, houses }, people, ownerHouse, myHouse] = await Promise.all([
    getHousehold(db, userId),
    getPeople(db, userId),
    getMyHouse(db, row.book.ownerId),
    getMyHouse(db, userId),
  ]);
  // Livro da casa: todos os moradores são donos.
  const joint = Boolean(ownerHouse?.jointBooks) && row.book.privacy !== "escondido";
  const owners = joint
    ? (await db.select({ id: resident.userId }).from(resident).where(eq(resident.houseId, ownerHouse!.id))).map((r) => r.id)
    : [row.book.ownerId];
  const houseOwner = ownerHouse && (await getHouseOwner(db, ownerHouse.id));
  const home = (id: string | null | undefined) => houses.find((h) => h.id === id);
  const rows = await db
    .select({ loan, person })
    .from(loan)
    .leftJoin(person, eq(person.id, loan.personId))
    .where(eq(loan.bookId, bookId))
    .orderBy(desc(loan.lentAt));
  // Contato e endereço vêm do cadastro atual da pessoa, quando ele existe, e da casa dela.
  // De alguém de outra família do dono do livro, só aparece o nome.
  const loans = rows.map((r) => {
    const own = withDue(r.loan, row.days);
    if (r.person && !people.some((p) => p.id === r.person!.id)) return { ...own, contact: "", address: "", house: null };
    const house = home(r.person ? r.person.houseId : members.find((m) => m.id === r.loan.borrowerId)?.houseId);
    return {
      ...own,
      contact: r.person ? r.person.contact : r.loan.contact,
      address: (r.person ? r.person.address : r.loan.address) || house?.address || "",
      house: house?.name ?? null,
    };
  });
  return {
    ...row.book,
    ownerName: joint ? ownerHouse!.name : row.ownerName,
    /** Quem pôs na estante. Em livro da casa, é quem confirma se ele sai. */
    addedBy: row.ownerName,
    joint,
    owners,
    isMine: owners.includes(userId),
    /** Meu, ou de quem mora comigo. */
    canEdit: row.book.ownerId === userId || (myHouse !== null && myHouse?.id === ownerHouse?.id),
    /** Em quantos dias os livros deste dono devem voltar. */
    returnDays: row.days,
    /** Responsável pela casa de quem é dono do livro. */
    houseOwner,
    house: home(members.find((m) => m.id === row.book.ownerId)?.houseId)?.name ?? null,
    loan: loans.find((l) => !l.returnedAt) ?? null,
    history: loans.filter((l) => l.returnedAt),
  };
});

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

export async function addBooks(db: Db | Tx, userId: string, inputs: NewBook[]) {
  if (inputs.length === 0) throw new UserError("Escolha pelo menos um livro.");
  if (inputs.length > 200) throw new UserError("Adicione no máximo 200 livros por vez.");
  return db
    .insert(book)
    .values(inputs.map((i) => ({ ...bookValues(i), ownerId: userId })))
    .returning({ id: book.id });
}

type BookEdit = { title: string; author: string; notes: string; genre: string; themes: string[]; isbn?: string };

export async function updateBook(db: Db, userId: string, bookId: string, input: BookEdit) {
  const { title, author, genre, themes } = bookValues(input);
  // Título ou autor corrigido: vale procurar de novo o que estiver faltando.
  const unlessRenamed = (column: AnyPgColumn) =>
    sql`case when ${book.title} = ${title} and ${book.author} = ${author} then ${column} end`;
  const typed = input.isbn?.trim();
  const isbn = typed && asIsbn(typed);
  if (typed && (!isbn || !isRealIsbn(isbn))) throw new UserError("Esse ISBN não confere. Ele fica na contracapa, com 13 números, ou 10 nos livros antigos.");
  await editBook(db, userId, bookId, (tx, before) =>
    tx
      .update(book)
      .set({
        title,
        author,
        notes: input.notes.trim().slice(0, 2000),
        genre,
        themes,
        coverCheckedAt: unlessRenamed(book.coverCheckedAt),
        genreCheckedAt: unlessRenamed(book.genreCheckedAt),
        ...(input.isbn !== undefined && (isbn || null) !== before.isbn
          ? // O que a pessoa escreve vale mais. Se ela apagar, o app não põe o mesmo de volta.
            { isbn: isbn || null, isbnCover: isbn ? null : before.coverUrl }
          : !before.isbn && { isbnCover: unlessRenamed(book.isbnCover) }),
      })
      .where(eq(book.id, bookId)),
  );
}

export async function setPrivacy(db: Db, userId: string, bookId: string, privacy: string) {
  const value = PRIVACY.find((p) => p === privacy);
  if (!value) throw new UserError("Escolha quem pode ver o livro.");
  // Esconder tira o livro da vista dos outros donos, então só quem adicionou pode.
  const allowed = value === "escondido" ? eq(book.ownerId, userId) : ownedBy(userId);
  const updated = isUuid(bookId)
    ? await db
        .update(book)
        .set({ privacy: value })
        .where(and(eq(book.id, bookId), allowed))
        .returning({ id: book.id })
    : [];
  if (!updated.length) throw new UserError("Só o dono pode mudar isso.");
}

/** O dono apaga na hora. Quem mora com ele só tira da estante, até o dono confirmar. */
export async function deleteBook(db: Db, userId: string, bookId: string) {
  await editBook(db, userId, bookId, async (tx, found) => {
    if (found.ownerId === userId) return tx.delete(book).where(eq(book.id, bookId));
    const [lent] = await tx.select({ id: loan.id }).from(loan).where(and(eq(loan.bookId, bookId), isNull(loan.returnedAt)));
    if (lent) throw new UserError("O livro está emprestado. Dê baixa quando ele voltar, e depois tire da estante.");
    return tx.update(book).set({ removedAt: new Date() }).where(eq(book.id, bookId));
  });
}

// ---- Empréstimos ----

export type PersonInput = {
  name: string;
  contact?: string;
  address?: string;
  inFamily?: boolean;
  familyId?: string;
  houseId?: string;
};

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

/**
 * Pessoas sem conta que eu posso ver: as que cadastrei, as das minhas famílias
 * e as de fora cadastradas por quem é da família.
 */
export const getPeople = cache(async (db: Db, userId: string) => {
  const [families, household] = await Promise.all([getFamilies(db, userId), householdIds(db, userId)]);
  return db
    .select()
    .from(person)
    .where(
      or(
        eq(person.ownerId, userId),
        and(eq(person.inFamily, true), inArray(person.familyId, families.map((f) => f.id))),
        and(eq(person.inFamily, false), inArray(person.ownerId, household)),
      ),
    )
    .orderBy(asc(sql`lower(${person.name})`));
});

/** A foto de quem está com um livro, se for alguém que eu conheço. De outra pessoa, só aparece o nome. */
export async function borrowerImages(db: Db, userId: string) {
  const [{ members }, friends, people] = await Promise.all([getHousehold(db, userId), getFriends(db, userId), getPeople(db, userId)]);
  const images = new Map<string, string | null>([...people, ...friends, ...members].map((p) => [p.id, p.image]));
  return (l: { borrowerId: string | null; personId: string | null }) => images.get(l.borrowerId ?? l.personId ?? "") ?? null;
}

/** Os campos da pessoa. Família e casa, só se ela for da família. */
async function personRow(db: Db, userId: string, input: PersonInput) {
  const values = personValues(input);
  if (!values.inFamily) return { ...values, familyId: null, houseId: null };
  const { families, houses } = await getHousehold(db, userId);
  const fam = input.familyId ? families.find((f) => f.id === input.familyId) : families[0];
  if (input.familyId && !fam) throw new UserError("Você não está nessa família.");
  if (input.houseId && !(fam?.houses ?? houses).some((h) => h.id === input.houseId))
    throw new UserError("Essa casa não é da sua família.");
  return { ...values, familyId: fam?.id ?? null, houseId: input.houseId || null };
}

/** Opções para "quem pegou", em grupos: cada casa da família, amigos e outras pessoas. */
export async function getBorrowers(db: Db, userId: string, owners: string[]) {
  const [{ members, houses }, friends, people] = await Promise.all([
    getHousehold(db, userId),
    getFriends(db, userId),
    getPeople(db, userId),
  ]);
  const memberIds = new Set(members.map((m) => m.id));
  const account = (p: Person) => ({ value: `user:${p.id}`, name: p.id === userId ? `${p.name} (eu)` : p.name, image: p.image });
  const saved = (p: (typeof people)[number]) => ({ value: `person:${p.id}`, name: p.name, image: p.image });
  const relatives = (houseId: string | null) => [
    ...members.filter((m) => !owners.includes(m.id) && m.houseId === houseId).map(account),
    ...people.filter((p) => p.inFamily && p.houseId === houseId).map(saved),
  ];
  return [
    ...houses.map((h) => ({ label: h.name, options: relatives(h.id) })),
    { label: houses.length ? "Família, sem casa definida" : "Família", options: relatives(null) },
    { label: "Amigos", options: friends.filter((f) => !owners.includes(f.id) && !memberIds.has(f.id)).map(account) },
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
  // Qualquer conta pode pegar um livro, mesmo sem ser da família nem amiga.
  const [account] =
    kind === "user" ? await db.select({ id: user.id, name: user.name }).from(user).where(eq(user.id, id)) : [];

  await db.transaction(async (tx) => {
    let who: { borrowerId?: string; personId?: string; borrowerName: string; contact?: string; address?: string };
    if (kind === "user") {
      if (!account) throw new UserError("Essa conta não existe mais.");
      if (target.owners.includes(account.id)) throw new UserError("Este livro já é dessa pessoa.");
      who = { borrowerId: account.id, borrowerName: account.name };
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
    // Quem pegou sai da fila.
    if (who.borrowerId) await tx.delete(bookQueue).where(and(eq(bookQueue.bookId, bookId), eq(bookQueue.userId, who.borrowerId)));
  });
}

export async function returnBook(db: Db, userId: string, bookId: string) {
  if (!isUuid(bookId)) throw new UserError("Livro não encontrado.");
  // Quem pegou pode devolver mesmo sem ver a estante do dono.
  const seen = await getBook(db, userId, bookId);
  const closed = await db
    .update(loan)
    .set({ returnedAt: new Date() })
    .where(and(eq(loan.bookId, bookId), isNull(loan.returnedAt), ...(seen ? [] : [eq(loan.borrowerId, userId)])))
    .returning({ id: loan.id });
  if (!seen && !closed.length) throw new UserError("Livro não encontrado.");
}

/** Livros de outras pessoas que estão comigo. */
export async function getBorrowed(db: Db, userId: string) {
  const rows = await db
    .select({
      id: book.id,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      ownerName: ownerLabel,
      lentAt: loan.lentAt,
      dueOn: loan.dueOn,
      recalled: sql<boolean>`${loan.recalledAt} is not null`,
      returnDays,
    })
    .from(loan)
    .innerJoin(book, eq(book.id, loan.bookId))
    .innerJoin(user, eq(user.id, book.ownerId))
    .leftJoin(loanRule, eq(loanRule.userId, book.ownerId))
    .where(and(eq(loan.borrowerId, userId), isNull(loan.returnedAt)))
    .orderBy(asc(loan.lentAt));
  return rows.map((r) => withDue(r, r.returnDays));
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
      ownerName: ownerLabel,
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
  const [created] = await db.insert(person).values({ ...(await personRow(db, userId, input)), ownerId: userId }).returning({ id: person.id });
  return created!.id;
}

export async function requirePerson(db: Db, userId: string, personId: string) {
  const found = (await getPeople(db, userId)).find((p) => p.id === personId);
  if (!found) throw new UserError("Pessoa não encontrada.");
  return found;
}

export async function updatePerson(db: Db, userId: string, personId: string, input: PersonInput) {
  const found = await requirePerson(db, userId, personId);
  // Editar não muda a pessoa de família.
  const values = await personRow(db, userId, { ...input, familyId: found.familyId ?? input.familyId });
  await db.update(person).set(values).where(eq(person.id, personId));
}

/** O histórico continua com o nome da pessoa. */
export async function deletePerson(db: Db, userId: string, personId: string) {
  await requirePerson(db, userId, personId);
  await db.delete(person).where(eq(person.id, personId));
}

// ---- Capas ----

async function putCover(tx: Tx, bookId: string, coverUrl: string | null) {
  await tx.update(book).set({ coverUrl, coverCheckedAt: new Date() }).where(eq(book.id, bookId));
  await tx.delete(coverPhoto).where(eq(coverPhoto.bookId, bookId));
}

export async function setCover(db: Db, userId: string, bookId: string, url: string | null) {
  const coverUrl = cleanCoverUrl(url);
  if (url && !coverUrl) throw new UserError("Essa capa não pode ser usada.");
  await editBook(db, userId, bookId, (tx) => putCover(tx, bookId, coverUrl));
}

export const MAX_COVER = 600_000;

/** Usa uma foto da capa, tirada em casa. */
export async function setCoverPhoto(db: Db, userId: string, bookId: string, data: Uint8Array) {
  const jpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (!jpeg || data.byteLength > MAX_COVER) throw new UserError("Essa foto não funciona aqui. Tente outra.");
  const id = crypto.randomUUID();
  await editBook(db, userId, bookId, async (tx) => {
    await putCover(tx, bookId, photoCover(id));
    await tx.insert(coverPhoto).values({ id, bookId, data });
  });
}

export async function getCoverPhoto(db: Db, id: string) {
  const [found] = await db.select({ data: coverPhoto.data }).from(coverPhoto).where(eq(coverPhoto.id, id));
  if (found) return found.data;
  // A capa que foi trocada por outra pessoa ainda aparece no aviso do dono.
  const [old] = await db
    .select({ data: bookChange.beforePhoto })
    .from(bookChange)
    .where(sql`${bookChange.before}->>'coverUrl' = ${photoCover(id)}`);
  return old?.data ?? null;
}

const needsCover = and(isNull(book.coverUrl), isNull(book.coverCheckedAt));
const needsGenre = and(eq(book.genre, ""), isNull(book.genreCheckedAt));

/** Meus livros sem capa ou sem gênero que ainda não foram procurados. */
export async function booksMissingInfo(db: Db, userId: string) {
  return db
    .select({ id: book.id, title: book.title, author: book.author, isbn: book.isbn })
    .from(book)
    .where(and(ownedBy(userId), isNull(book.removedAt), or(needsCover, needsGenre)))
    .orderBy(asc(sql`lower(${book.title})`));
}

/** Preenche só o que falta: o que a pessoa escolheu não é trocado. */
export async function fillInfo(
  db: Db,
  userId: string,
  bookId: string,
  info: { coverUrl: string | null; genre: string; themes: string[] },
) {
  const mine = and(eq(book.id, bookId), ownedBy(userId));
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

const needsIsbn = and(isNotNull(book.coverUrl), sql`${book.isbnCover} is distinct from ${book.coverUrl}`, or(isNull(book.isbn), isNotNull(book.isbnCover)));
/** A capa mudou, ou ainda não foi usada para achar o ISBN. O que a pessoa informou não conta. */
export const wantsIsbn = (b: Pick<Book, "isbn" | "isbnCover" | "coverUrl">) => b.coverUrl !== null && b.isbnCover !== b.coverUrl && (!b.isbn || b.isbnCover !== null);

/** Meus livros com capa em que o ISBN ainda não foi procurado. Em ordem sorteada, para um que falhe não travar a fila. */
export async function booksMissingIsbn(db: Db, userId: string) {
  return db
    .select({ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl })
    .from(book)
    .where(and(ownedBy(userId), isNull(book.removedAt), needsIsbn))
    .orderBy(sql`random()`);
}

/** A foto da capa deste livro, se for uma foto. */
export async function photoOf(db: Db, bookId: string) {
  const [found] = await db.select({ data: coverPhoto.data }).from(coverPhoto).where(eq(coverPhoto.bookId, bookId));
  return found?.data ?? null;
}

/** Guarda o ISBN achado, se a capa ainda for a mesma e a pessoa não tiver informado outro. */
export async function fillIsbn(db: Db, bookId: string, coverUrl: string, isbn: string | null) {
  await db.update(book).set({ isbn, isbnCover: coverUrl }).where(and(eq(book.id, bookId), eq(book.coverUrl, coverUrl), needsIsbn));
}

// ---- Família, amigos e convites ----

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Quem entra em uma casa ou família deixa de usar só como catálogo. */
export const endSolo = (tx: Db | Tx, userId: string) => tx.update(profile).set({ solo: false }).where(eq(profile.userId, userId));

/** Entra na família levando a própria casa, que continua também nas outras famílias. */
export async function joinFamily(tx: Tx, userId: string, familyId: string, sharesBooks = true) {
  const joined = await tx
    .insert(familyMember)
    .values({ userId, familyId, sharesBooks })
    .onConflictDoNothing()
    .returning({ userId: familyMember.userId });
  if (!joined.length) throw new UserError("Você já está nessa família.");
  await endSolo(tx, userId);
  await ensureFamilyOwner(tx, familyId);
  const [home] = await tx.select().from(resident).where(eq(resident.userId, userId));
  if (home) {
    await tx.insert(familyHouse).values({ familyId, houseId: home.houseId }).onConflictDoNothing();
    // Quem mora comigo recebe o convite também, e decide se quer entrar.
    const roommates = await tx
      .select({ id: resident.userId })
      .from(resident)
      .leftJoin(familyMember, and(eq(familyMember.userId, resident.userId), eq(familyMember.familyId, familyId)))
      .where(and(eq(resident.houseId, home.houseId), isNull(familyMember.userId)));
    if (roommates.length)
      await tx
        .insert(familyInvite)
        .values(roommates.map((r) => ({ familyId, fromUserId: userId, toUserId: r.id })))
        .onConflictDoNothing();
  }
  await tx.delete(familyInvite).where(and(eq(familyInvite.familyId, familyId), eq(familyInvite.toUserId, userId)));
  // Quem eu cadastrei antes de ter uma família passa a ser da primeira em que entro.
  const mine = await tx.select({ id: familyMember.familyId }).from(familyMember).where(eq(familyMember.userId, userId));
  if (mine.length === 1)
    await tx
      .update(person)
      .set({ familyId })
      .where(and(eq(person.ownerId, userId), eq(person.inFamily, true), isNull(person.familyId)));
}

/** Família sem dono passa para o admin mais antigo, ou para quem entrou primeiro. */
async function ensureFamilyOwner(tx: Tx, familyId: string) {
  const [first] = await tx
    .select({ id: familyMember.userId, role: familyMember.role })
    .from(familyMember)
    .where(eq(familyMember.familyId, familyId))
    .orderBy(sql`case ${familyMember.role} when 'dono' then 0 when 'admin' then 1 else 2 end`, asc(familyMember.joinedAt), asc(familyMember.userId))
    .limit(1);
  if (first && first.role !== "dono")
    await tx.update(familyMember).set({ role: "dono" }).where(and(eq(familyMember.familyId, familyId), eq(familyMember.userId, first.id)));
}

/** Passa a morar em uma casa, que entra em todas as minhas famílias. */
export async function moveTo(tx: Tx, userId: string, houseId: string) {
  const [before] = await tx.select().from(resident).where(eq(resident.userId, userId));
  if (before?.houseId !== houseId) {
    await tx
      .insert(resident)
      .values({ userId, houseId })
      .onConflictDoUpdate({ target: resident.userId, set: { houseId, isOwner: false } });
    await endSolo(tx, userId);
    await ensureOwner(tx, houseId);
    // Quem mudou de casa não espera mais resposta de outra.
    await tx.delete(houseRequest).where(eq(houseRequest.userId, userId));
  }
  const mine = await tx.select({ familyId: familyMember.familyId }).from(familyMember).where(eq(familyMember.userId, userId));
  if (mine.length)
    await tx
      .insert(familyHouse)
      .values(mine.map((m) => ({ ...m, houseId })))
      .onConflictDoNothing();
  if (before && before.houseId !== houseId) {
    // Quem saiu da casa não convida mais ninguém para ela.
    await tx
      .delete(houseInvite)
      .where(and(eq(houseInvite.houseId, before.houseId), eq(houseInvite.fromUserId, userId)));
    await ensureOwner(tx, before.houseId);
    await dropEmptyHouses(tx, [before.houseId]);
  }
}

/** Se a casa ficou sem responsável, passa para a conta mais antiga que mora nela. */
async function ensureOwner(tx: Tx, houseId: string) {
  if (await getHouseOwner(tx, houseId)) return;
  const [next] = await tx
    .select({ id: resident.userId })
    .from(resident)
    .innerJoin(user, eq(user.id, resident.userId))
    .where(eq(resident.houseId, houseId))
    .orderBy(asc(user.createdAt), asc(user.id))
    .limit(1);
  if (next) await tx.update(resident).set({ isOwner: true }).where(eq(resident.userId, next.id));
}

/** Quem responde pela casa. Null quando ninguém com conta mora nela. */
export async function getHouseOwner(db: Db | Tx, houseId: string): Promise<Person | null> {
  const [owner] = await db
    .select(personColumns)
    .from(resident)
    .innerJoin(user, eq(user.id, resident.userId))
    .where(and(eq(resident.houseId, houseId), eq(resident.isOwner, true)));
  return owner ?? null;
}

/** A minha casa, se eu for responsável por ela. */
export async function requireMyHouse(db: Db, userId: string) {
  const mine = await getMyHouse(db, userId);
  if (!mine) throw new UserError("Cadastre a sua casa primeiro.");
  const owner = await getHouseOwner(db, mine.id);
  if (owner?.id !== userId) throw new UserError(`Só ${owner?.name ?? "o responsável"}, responsável pela casa, pode fazer isso.`);
  return mine;
}

/** Apaga, entre estas casas, as que ficaram sem família e sem morador com conta. */
export async function dropEmptyHouses(tx: Tx, houseIds: string[]) {
  await tx.delete(house).where(
    and(
      inArray(house.id, houseIds),
      notExists(tx.select().from(familyHouse).where(eq(familyHouse.houseId, house.id))),
      notExists(tx.select().from(resident).where(eq(resident.houseId, house.id))),
    ),
  );
}

export async function createFamily(db: Db, userId: string, name: string) {
  const familyName = clean(name, 80);
  if (!familyName) throw new UserError("Dê um nome para a família.");
  let id = "";
  await db.transaction(async (tx) => {
    const [created] = await tx.insert(family).values({ name: familyName }).returning({ id: family.id });
    await joinFamily(tx, userId, created!.id);
    id = created!.id;
  });
  return id;
}

export async function renameFamily(db: Db, userId: string, familyId: string, name: string, city = "") {
  const familyName = clean(name, 80);
  if (!familyName) throw new UserError("Dê um nome para a família.");
  const fam = await requireOwner(db, userId, familyId);
  await db.update(family).set({ name: familyName, city: clean(city, 80) }).where(eq(family.id, fam.id));
}

/** Quem sai leva a própria casa e as pessoas que cadastrou. */
export async function leaveFamily(db: Db, userId: string, familyId: string) {
  await requireFamily(db, userId, familyId);
  await db.transaction((tx) => leave(tx, userId, familyId));
}

export async function leave(tx: Tx, userId: string, familyId: string) {
  const left = await tx
    .delete(familyMember)
    .where(and(eq(familyMember.userId, userId), eq(familyMember.familyId, familyId)))
    .returning({ familyId: familyMember.familyId });
  if (!left.length) return;
  await ensureFamilyOwner(tx, familyId);
  // Os convites de quem saiu param de valer para esta família.
  await tx.delete(invite).where(and(eq(invite.fromUserId, userId), eq(invite.familyId, familyId)));
  await tx.delete(familyInvite).where(and(eq(familyInvite.fromUserId, userId), eq(familyInvite.familyId, familyId)));

  const [home] = await tx.select().from(resident).where(eq(resident.userId, userId));
  const rest = await tx
    .select({ houseId: resident.houseId })
    .from(familyMember)
    .leftJoin(resident, eq(resident.userId, familyMember.userId))
    .where(eq(familyMember.familyId, familyId));

  // Se mais alguém da família mora comigo, a casa continua nela.
  const taken = home && !rest.some((m) => m.houseId === home.houseId) ? home.houseId : null;
  if (taken)
    await tx.delete(familyHouse).where(and(eq(familyHouse.familyId, familyId), eq(familyHouse.houseId, taken)));

  // Pessoa que se separou da casa onde morava guarda o endereço dela.
  const people = await tx
    .select({ person, home: house.address })
    .from(person)
    .leftJoin(house, eq(house.id, person.houseId))
    .where(eq(person.familyId, familyId));
  for (const { person: p, home: address } of people) {
    const isMine = p.ownerId === userId;
    const splits = isMine ? p.houseId !== home?.houseId : p.houseId === taken;
    if (!isMine && !(p.houseId && splits)) continue;
    await tx
      .update(person)
      .set({
        ...(isMine && { familyId: null }),
        ...(splits && { houseId: null, address: p.address || address || "" }),
      })
      .where(eq(person.id, p.id));
  }

  if (rest.length) return;
  const linked = await tx.select({ id: familyHouse.houseId }).from(familyHouse).where(eq(familyHouse.familyId, familyId));
  await tx.delete(family).where(eq(family.id, familyId));
  await dropEmptyHouses(tx, linked.map((h) => h.id));
}

// ---- Buscar pessoas com conta ----

export type FoundUser = Person & { email: string; relation: "familia" | "amigo" | null };

/** Mostra só o bastante do e-mail para reconhecer a pessoa. */
export const maskEmail = (email: string) => {
  const [name = "", host = ""] = email.split("@");
  return `${name.slice(0, name.length > 3 ? 2 : 1)}•••@${host}`;
};

const plain = (column: AnyPgColumn) =>
  sql`translate(lower(${column}), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')`;

/** Contas do app por parte do nome, ou pelo e-mail completo. */
export async function searchUsers(db: Db, userId: string, query: string): Promise<FoundUser[]> {
  const text = clean(query, 254).toLowerCase();
  if (text.length < 2) return [];
  const name = text.normalize("NFD").replace(/\p{M}/gu, "");
  const [rows, household, friends] = await Promise.all([
    db
      .select({ ...personColumns, email: user.email })
      .from(user)
      .where(
        and(
          ne(user.id, userId),
          // As contas de teste só aparecem para quem as criou.
          notExists(db.select().from(demoAccount).where(and(eq(demoAccount.userId, user.id), ne(demoAccount.forUserId, userId)))),
          text.includes("@") ? eq(sql`lower(${user.email})`, text) : sql`strpos(${plain(user.name)}, ${name}) > 0`,
        ),
      )
      .orderBy(asc(user.name), asc(user.id))
      .limit(8),
    householdIds(db, userId),
    getFriends(db, userId),
  ]);
  return rows.map((u) => ({
    ...u,
    email: maskEmail(u.email),
    relation: household.includes(u.id) ? "familia" : friends.some((f) => f.id === u.id) ? "amigo" : null,
  }));
}

export type FoundHouse = { id: string; name: string; ownerName: string; ownerEmail: string; status: "dentro" | "convidada" | null };

/** Casas do app por parte do nome dela ou do responsável, ou pelo e-mail completo dele. Nunca mostra o endereço. Só para quem pode convidar. */
export async function searchHouses(db: Db, userId: string, familyId: string, query: string): Promise<FoundHouse[]> {
  const fam = await requireAdmin(db, userId, familyId);
  const text = clean(query, 254).toLowerCase();
  if (text.length < 2) return [];
  const name = text.normalize("NFD").replace(/\p{M}/gu, "");
  const rows = await db
    .select({ id: house.id, name: house.name, ownerId: user.id, ownerName: user.name, ownerEmail: user.email, inside: familyHouse.houseId, invited: familyInvite.id })
    .from(house)
    .innerJoin(resident, and(eq(resident.houseId, house.id), eq(resident.isOwner, true)))
    .innerJoin(user, eq(user.id, resident.userId))
    .leftJoin(familyHouse, and(eq(familyHouse.houseId, house.id), eq(familyHouse.familyId, fam.id)))
    .leftJoin(familyInvite, and(eq(familyInvite.toUserId, user.id), eq(familyInvite.familyId, fam.id)))
    .where(
      and(
        ne(user.id, userId),
        notExists(db.select().from(demoAccount).where(and(eq(demoAccount.userId, user.id), ne(demoAccount.forUserId, userId)))),
        text.includes("@")
          ? eq(sql`lower(${user.email})`, text)
          : or(sql`strpos(${plain(house.name)}, ${name}) > 0`, sql`strpos(${plain(user.name)}, ${name}) > 0`),
      ),
    )
    .orderBy(asc(house.name), asc(house.id))
    .limit(8);
  return rows.map(({ ownerId, inside, invited, ...h }) => ({
    ...h,
    ownerEmail: maskEmail(h.ownerEmail),
    status: inside || fam.members.some((m) => m.id === ownerId) ? "dentro" : invited ? "convidada" : null,
  }));
}

async function requireUser(db: Db, id: string) {
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.id, id));
  if (!found) throw new UserError("Essa conta não existe mais.");
}

// ---- Convites para quem já tem conta ----
// O aviso fica na conta da pessoa até ela responder.

export async function inviteToFamily(db: Db, userId: string, familyId: string, toUserId: string) {
  const fam = await requireAdmin(db, userId, familyId);
  await requireUser(db, toUserId);
  if (fam.members.some((m) => m.id === toUserId)) throw new UserError("Essa pessoa já está na família.");
  const sent = await db
    .insert(familyInvite)
    .values({ familyId: fam.id, fromUserId: userId, toUserId })
    .onConflictDoNothing()
    .returning({ id: familyInvite.id });
  if (!sent.length) throw new UserError("Essa pessoa já tem um convite desta família esperando resposta.");
}

/** Chama uma casa inteira: quem responde é o responsável por ela, e a casa entra quando ele aceita. */
export async function inviteHouse(db: Db, userId: string, familyId: string, houseId: string) {
  await requireAdmin(db, userId, familyId);
  const [owner] = isUuid(houseId)
    ? await db.select({ id: resident.userId }).from(resident).where(and(eq(resident.houseId, houseId), eq(resident.isOwner, true)))
    : [];
  if (!owner) throw new UserError("Essa casa não tem mais um responsável com conta.");
  await inviteToFamily(db, userId, familyId, owner.id);
}

/** Convites que a minha família mandou e ninguém respondeu ainda. */
export async function getSentInvites(db: Db, familyId: string) {
  return db
    .select({ id: familyInvite.id, toId: user.id, name: user.name })
    .from(familyInvite)
    .innerJoin(user, eq(user.id, familyInvite.toUserId))
    .where(eq(familyInvite.familyId, familyId))
    .orderBy(asc(familyInvite.createdAt));
}

export async function cancelFamilyInvite(db: Db, userId: string, inviteId: string) {
  if (!isUuid(inviteId)) return;
  const [found] = await db.select().from(familyInvite).where(eq(familyInvite.id, inviteId));
  if (!found) return;
  if (found.fromUserId !== userId) await requireAdmin(db, userId, found.familyId);
  await db.delete(familyInvite).where(eq(familyInvite.id, inviteId));
}

export async function answerFamilyInvite(db: Db, userId: string, inviteId: string, accept: boolean, sharesBooks = true) {
  return db.transaction(async (tx) => {
    const [found] = isUuid(inviteId)
      ? await tx
          .delete(familyInvite)
          .where(and(eq(familyInvite.id, inviteId), eq(familyInvite.toUserId, userId)))
          .returning({ familyId: familyInvite.familyId })
      : [];
    if (!found && accept) throw new UserError("Este convite foi cancelado.");
    if (found && accept) await joinFamily(tx, userId, found.familyId, sharesBooks);
    return found?.familyId;
  });
}

/** Chama alguém para morar na minha casa. */
export async function inviteToHouse(db: Db, userId: string, toUserId: string) {
  const mine = await requireMyHouse(db, userId);
  await requireUser(db, toUserId);
  if ((await getMyHouse(db, toUserId))?.id === mine.id) throw new UserError("Essa pessoa já mora com você.");
  const sent = await db
    .insert(houseInvite)
    .values({ houseId: mine.id, fromUserId: userId, toUserId })
    .onConflictDoNothing()
    .returning({ houseId: houseInvite.houseId });
  if (!sent.length) throw new UserError("Essa pessoa já tem um convite para a sua casa esperando resposta.");
}

export async function answerHouseInvite(db: Db, userId: string, houseId: string, accept: boolean, merge = false) {
  return db.transaction(async (tx) => {
    const [found] = isUuid(houseId)
      ? await tx
          .delete(houseInvite)
          .where(and(eq(houseInvite.houseId, houseId), eq(houseInvite.toUserId, userId)))
          .returning({ from: houseInvite.fromUserId })
      : [];
    if (!accept) return null;
    if (!found) throw new UserError("Este convite foi cancelado.");
    return settleIn(tx, userId, found.from, houseId, merge);
  });
}

/** O mesmo convite, por link: quem acabou de criar a conta entra sem cadastrar casa nem família. */
export async function acceptHouseLink(db: Db, userId: string, code: string, merge = false) {
  const found = await getInvite(db, code);
  if (!found?.houseId) throw new UserError(DEAD_LINK);
  const { fromId, houseId } = found;
  if (fromId === userId) throw new UserError(OWN_LINK);
  if ((await getMyHouse(db, userId))?.id === houseId) throw new UserError("Você já mora nessa casa.");
  return db.transaction(async (tx) => {
    await spendLink(tx, code);
    await tx.delete(houseInvite).where(and(eq(houseInvite.houseId, houseId), eq(houseInvite.toUserId, userId)));
    return settleIn(tx, userId, fromId, houseId, merge);
  });
}

/** As famílias da pessoa em que esta casa está. */
export const familiesOfHouse = (tx: Tx, userId: string, houseId: string) =>
  tx
    .select({ id: familyMember.familyId })
    .from(familyMember)
    .innerJoin(familyHouse, and(eq(familyHouse.familyId, familyMember.familyId), eq(familyHouse.houseId, houseId)))
    .where(eq(familyMember.userId, userId))
    .orderBy(asc(familyMember.joinedAt));

type Both = { from: string; to: string } | null;

/**
 * A pessoa passa a morar na casa e entra nas famílias dela de que participa quem convidou.
 * Se já tinha outra família, devolve as duas, para a pessoa comparar e juntar.
 */
async function settleIn(tx: Tx, userId: string, fromId: string, houseId: string, merge: boolean): Promise<Both> {
  const [before] = await tx.select().from(resident).where(eq(resident.userId, userId));
  if (merge && before && before.houseId !== houseId) await absorbHouse(tx, userId, before.houseId, houseId);
  else await moveTo(tx, userId, houseId);
  const families = await familiesOfHouse(tx, fromId, houseId);
  const mine = await tx.select({ id: familyMember.familyId }).from(familyMember).where(eq(familyMember.userId, userId));
  const joined = families.filter((f) => !mine.some((m) => m.id === f.id));
  for (const f of joined) await joinFamily(tx, userId, f.id);
  // Convites de outras casas das mesmas famílias perderam o sentido: a pessoa já disse onde mora.
  if (families.length)
    await tx.delete(houseInvite).where(
      and(
        eq(houseInvite.toUserId, userId),
        inArray(
          houseInvite.houseId,
          tx
            .select({ id: familyHouse.houseId })
            .from(familyHouse)
            .where(inArray(familyHouse.familyId, families.map((f) => f.id))),
        ),
      ),
    );
  const other = mine.find((m) => !families.some((f) => f.id === m.id));
  return joined.length && other ? { from: other.id, to: joined[0]!.id } : null;
}

/** Convites para a minha casa que ninguém respondeu ainda. */
export async function getSentHouseInvites(db: Db, userId: string) {
  return db
    .select({ id: user.id, name: user.name })
    .from(houseInvite)
    .innerJoin(user, eq(user.id, houseInvite.toUserId))
    .where(eq(houseInvite.fromUserId, userId))
    .orderBy(asc(houseInvite.createdAt));
}

export async function cancelHouseInvite(db: Db, userId: string, toUserId: string) {
  await db.delete(houseInvite).where(and(eq(houseInvite.fromUserId, userId), eq(houseInvite.toUserId, toUserId)));
}

export async function askFriend(db: Db, userId: string, toUserId: string) {
  if (toUserId === userId) throw new UserError("Essa conta é a sua.");
  await requireUser(db, toUserId);
  if ((await getFriends(db, userId)).some((f) => f.id === toUserId)) throw new UserError("Vocês já são amigos.");
  // Se a pessoa já tinha pedido, os dois querem: vira amizade.
  if (await answerFriend(db, userId, toUserId, true)) return;
  await db.insert(friendRequest).values({ fromUserId: userId, toUserId }).onConflictDoNothing();
}

/** Responde um pedido recebido. Diz se ele ainda existia. */
export async function answerFriend(db: Db, userId: string, fromUserId: string, accept: boolean) {
  return db.transaction(async (tx) => {
    const found = await tx
      .delete(friendRequest)
      .where(and(eq(friendRequest.fromUserId, fromUserId), eq(friendRequest.toUserId, userId)))
      .returning({ from: friendRequest.fromUserId });
    if (found.length && accept) await tx.insert(friendship).values(pair(userId, fromUserId)).onConflictDoNothing();
    return found.length > 0;
  });
}

/** Pedidos de amizade que eu mandei e ninguém respondeu ainda. */
export async function getSentFriendRequests(db: Db, userId: string) {
  return db
    .select({ id: user.id, name: user.name })
    .from(friendRequest)
    .innerJoin(user, eq(user.id, friendRequest.toUserId))
    .where(eq(friendRequest.fromUserId, userId))
    .orderBy(asc(friendRequest.createdAt));
}

export async function cancelFriendRequest(db: Db, userId: string, toUserId: string) {
  await db
    .delete(friendRequest)
    .where(and(eq(friendRequest.fromUserId, userId), eq(friendRequest.toUserId, toUserId)));
}

/** Tudo que espera uma resposta minha. */
export const getNotices = cache(async (db: Db, userId: string) => {
  const [invited, friends, houses, requests, asks] = await Promise.all([
    db
      .select({ id: familyInvite.id, familyId: family.id, familyName: family.name, fromName: user.name, fromEmail: user.email })
      .from(familyInvite)
      .innerJoin(family, eq(family.id, familyInvite.familyId))
      .innerJoin(user, eq(user.id, familyInvite.fromUserId))
      .where(eq(familyInvite.toUserId, userId))
      .orderBy(asc(familyInvite.createdAt)),
    db
      .select({ id: user.id, fromName: user.name, fromEmail: user.email })
      .from(friendRequest)
      .innerJoin(user, eq(user.id, friendRequest.fromUserId))
      .where(eq(friendRequest.toUserId, userId))
      .orderBy(asc(friendRequest.createdAt)),
    db
      .select({ id: house.id, houseName: house.name, jointBooks: house.jointBooks, merge: houseInvite.merge, fromName: user.name, fromEmail: user.email })
      .from(houseInvite)
      .innerJoin(house, eq(house.id, houseInvite.houseId))
      .innerJoin(user, eq(user.id, houseInvite.fromUserId))
      .where(eq(houseInvite.toUserId, userId))
      .orderBy(asc(houseInvite.createdAt)),
    getHouseRequests(db, userId),
    db
      .select({ id: user.id, fromName: user.name, fromEmail: user.email })
      .from(familyRequest)
      .innerJoin(user, eq(user.id, familyRequest.fromUserId))
      .where(eq(familyRequest.toUserId, userId))
      .orderBy(asc(familyRequest.createdAt)),
  ]);
  // Para qual família dá para chamar quem pediu: só as que eu administro.
  const adminOf = asks.length
    ? await db
        .select({ id: family.id, name: family.name })
        .from(familyMember)
        .innerJoin(family, eq(family.id, familyMember.familyId))
        .where(and(eq(familyMember.userId, userId), ne(familyMember.role, "membro")))
        .orderBy(asc(familyMember.joinedAt))
    : [];
  // O convite para a casa já leva para a família: o da família só aparece se a pessoa recusar a casa.
  const covered = houses.length
    ? await db
        .select({ familyId: familyHouse.familyId })
        .from(houseInvite)
        .innerJoin(familyHouse, eq(familyHouse.houseId, houseInvite.houseId))
        .innerJoin(familyMember, and(eq(familyMember.familyId, familyHouse.familyId), eq(familyMember.userId, houseInvite.fromUserId)))
        .where(eq(houseInvite.toUserId, userId))
    : [];
  const families = invited.filter((i) => !covered.some((c) => c.familyId === i.familyId));
  // Quem já tem família pode juntar as duas.
  const mine =
    families.length
      ? await db
          .select({ id: family.id, name: family.name })
          .from(familyMember)
          .innerJoin(family, eq(family.id, familyMember.familyId))
          .where(eq(familyMember.userId, userId))
          .orderBy(asc(familyMember.joinedAt))
      : [];
  const myHouse = houses.length ? await getMyHouse(db, userId) : null;
  const all = [families, friends, houses, requests, asks];
  return { families, friends, houses, requests, asks, adminOf, mine, myHouse, count: all.reduce((sum, x) => sum + x.length, 0) };
});

// ---- Casas ----

const withoutFamily = (userId: AnyPgColumn) => sql<boolean>`not exists (select 1 from ${familyMember} theirs where theirs.user_id = ${userId})`;

/** Quem pediu para morar na casa pela qual eu respondo. */
async function getHouseRequests(db: Db, userId: string) {
  return db
    .select({ id: user.id, fromName: user.name, fromEmail: user.email, houseName: house.name, merge: houseRequest.merge, /** Ainda sem família: ao entrar na casa, entra nas dela. */ newcomer: withoutFamily(houseRequest.userId) })
    .from(houseRequest)
    .innerJoin(resident, and(eq(resident.houseId, houseRequest.houseId), eq(resident.userId, userId), eq(resident.isOwner, true)))
    .innerJoin(house, eq(house.id, houseRequest.houseId))
    .innerJoin(user, eq(user.id, houseRequest.userId))
    .orderBy(asc(houseRequest.createdAt));
}

/** Pede para morar em uma casa. Um pedido novo toma o lugar do anterior. */
export async function askHouse(db: Db | Tx, userId: string, houseId: string, merge = false) {
  await db
    .insert(houseRequest)
    .values({ userId, houseId, merge })
    .onConflictDoUpdate({ target: houseRequest.userId, set: { houseId, merge, createdAt: new Date() } });
}

async function checkHouse(db: Db, userId: string, houseId: string) {
  const { houses } = await getHousehold(db, userId);
  if (!houses.some((h) => h.id === houseId)) throw new UserError("Essa casa não é da sua família.");
}

function houseValues(input: { name: string; address: string }) {
  const name = clean(input.name, 80);
  if (!name) throw new UserError("Dê um nome para a casa.");
  return { name, address: clean(input.address, 300) };
}

export async function addHouse(db: Db, userId: string, familyId: string, input: { name: string; address: string }) {
  const fam = await requireAdmin(db, userId, familyId);
  const values = houseValues(input);
  await db.transaction(async (tx) => {
    const [created] = await tx.insert(house).values(values).returning({ id: house.id });
    await tx.insert(familyHouse).values({ familyId: fam.id, houseId: created!.id });
  });
}

/**
 * Diz onde eu moro: uma casa que já existe ou uma nova. Ela passa a fazer parte de todas as minhas famílias.
 * Se alguém com conta já mora na casa, vira um pedido, e devolve o nome de quem precisa aceitar.
 */
export async function setMyHouse(db: Db, userId: string, houseId: string, input: { name: string; address: string }) {
  if (houseId) {
    await checkHouse(db, userId, houseId);
    const owner = await getHouseOwner(db, houseId);
    if (owner && (await getMyHouse(db, userId))?.id !== houseId) {
      await askHouse(db, userId, houseId);
      return owner.name;
    }
  }
  const values = houseId ? null : houseValues(input);
  await db.transaction(async (tx) => {
    const id = values ? (await tx.insert(house).values(values).returning({ id: house.id }))[0]!.id : houseId;
    await moveTo(tx, userId, id);
  });
  return null;
}

export const getMyHouse = cache(async (db: Db, userId: string) => {
  const [mine] = await db
    .select(houseColumns)
    .from(resident)
    .innerJoin(house, eq(house.id, resident.houseId))
    .where(eq(resident.userId, userId));
  return mine ?? null;
});

export async function updateHouse(db: Db, userId: string, houseId: string, input: { name: string; address: string }) {
  await checkHouse(db, userId, houseId);
  const owner = await getHouseOwner(db, houseId);
  if (owner && owner.id !== userId) throw new UserError(`Só ${owner.name}, responsável pela casa, pode editar.`);
  await db.update(house).set(houseValues(input)).where(eq(house.id, houseId));
}

/**
 * A casa antiga vira a outra: quem está nela sem conta vai junto, e ela sai das minhas famílias.
 * Onde ainda houver alguém com conta morando nela, ela continua como está.
 */
export async function absorbHouse(tx: Tx, userId: string, old: string, into: string) {
  const [before] = await tx.select().from(house).where(eq(house.id, old));
  await tx
    .update(person)
    .set({ houseId: into })
    .where(and(eq(person.ownerId, userId), isNull(person.familyId), eq(person.houseId, old)));
  const [mine] = await tx.select().from(resident).where(eq(resident.userId, userId));
  if (mine?.houseId === old) await moveTo(tx, userId, into);

  const linked = await tx
    .select({ familyId: familyHouse.familyId, houseId: familyHouse.houseId })
    .from(familyHouse)
    .innerJoin(familyMember, and(eq(familyMember.familyId, familyHouse.familyId), eq(familyMember.userId, userId)))
    .where(inArray(familyHouse.houseId, [old, into]));
  const has = (familyId: string, houseId: string) => linked.some((l) => l.familyId === familyId && l.houseId === houseId);
  for (const familyId of new Set(linked.map((l) => l.familyId))) {
    if (!has(familyId, old) || !has(familyId, into)) continue;
    const left = await tx
      .select({ id: resident.userId })
      .from(resident)
      .innerJoin(familyMember, and(eq(familyMember.userId, resident.userId), eq(familyMember.familyId, familyId)))
      .where(eq(resident.houseId, old));
    if (left.length) continue;
    await tx.update(person).set({ houseId: into }).where(and(eq(person.familyId, familyId), eq(person.houseId, old)));
    await tx.delete(familyHouse).where(and(eq(familyHouse.familyId, familyId), eq(familyHouse.houseId, old)));
  }
  if (before?.address)
    await tx.update(house).set({ address: before.address }).where(and(eq(house.id, into), eq(house.address, "")));
  await dropEmptyHouses(tx, [old]);
}

/**
 * Junta duas casas da mesma família. A que fica é a minha, e só o responsável por ela pode juntar.
 * Ninguém com conta muda de casa sem querer: quem mora na outra recebe um pedido.
 * Devolve os nomes de quem precisa aceitar.
 */
export async function joinHouses(db: Db, userId: string, input: { houseId: string; otherId: string; name: string }) {
  const { families, members } = await getHousehold(db, userId);
  const home = members.find((m) => m.id === userId)?.houseId;
  let [keep, drop] = [input.houseId, input.otherId];
  const together = families.some((f) => [keep, drop].every((id) => f.houses.some((h) => h.id === id)));
  if (keep === drop || !together) throw new UserError("Escolha duas casas da mesma família.");
  const { name } = houseValues({ name: input.name, address: "" });
  if (drop === home) [keep, drop] = [drop, keep];
  if (keep === home) await requireMyHouse(db, userId);

  const guests = members.filter((m) => m.houseId === drop);
  if (keep !== home && members.some((m) => m.houseId === keep || m.houseId === drop))
    throw new UserError("Peça para o responsável por uma delas juntar as duas.");
  if (guests.length) {
    await db
      .insert(houseInvite)
      .values(guests.map((m) => ({ houseId: keep, fromUserId: userId, toUserId: m.id, merge: true })))
      .onConflictDoUpdate({ target: [houseInvite.houseId, houseInvite.toUserId], set: { fromUserId: userId, merge: true } });
    return guests.map((m) => m.name);
  }
  await db.transaction(async (tx) => {
    await absorbHouse(tx, userId, drop, keep);
    await tx.update(house).set({ name }).where(eq(house.id, keep));
  });
  return [];
}

/** Tira a casa desta família. Quem morava nela continua na família, sem casa definida. */
export async function removeHouse(db: Db, userId: string, familyId: string, houseId: string) {
  const fam = await requireAdmin(db, userId, familyId);
  const found = fam.houses.find((h) => h.id === houseId);
  if (!found) throw new UserError("Essa casa não é da sua família.");
  if (fam.members.some((m) => m.houseId === houseId)) throw new UserError("Alguém com conta mora nessa casa.");
  await db.transaction(async (tx) => {
    await tx.delete(familyHouse).where(and(eq(familyHouse.familyId, fam.id), eq(familyHouse.houseId, houseId)));
    await tx
      .update(person)
      .set({ houseId: null, address: sql`coalesce(nullif(${person.address}, ''), ${found.address})` })
      .where(and(eq(person.familyId, fam.id), eq(person.houseId, houseId)));
    await dropEmptyHouses(tx, [houseId]);
  });
}

const pair = (a: string, b: string) => (a < b ? { userA: a, userB: b } : { userA: b, userB: a });

export async function removeFriend(db: Db, userId: string, friendId: string) {
  const { userA, userB } = pair(userId, friendId);
  await db.delete(friendship).where(and(eq(friendship.userA, userA), eq(friendship.userB, userB)));
}

const INVITE_DAYS = 7;
const DEAD_LINK = "Este convite venceu ou já foi usado.";
const OWN_LINK = "Este convite é seu. Mande o link para outra pessoa.";

/** Cada link vale para uma pessoa. */
async function spendLink(tx: Tx, code: string) {
  const used = await tx.delete(invite).where(eq(invite.code, code)).returning({ code: invite.code });
  if (!used.length) throw new UserError(DEAD_LINK);
}

export type InviteKind = "amigo" | "familia" | "casa";

export async function createInvite(db: Db, userId: string, kind: InviteKind, inFamily = "") {
  let familyId: string | null = null;
  if (kind === "familia") familyId = (await requireAdmin(db, userId, inFamily)).id;
  const houseId = kind === "casa" ? (await requireMyHouse(db, userId)).id : null;
  const code = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");
  await db.insert(invite).values({
    code,
    fromUserId: userId,
    familyId,
    houseId,
    expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
  });
  return code;
}

export async function getInvite(db: Db, code: string) {
  const [row] = await db
    .select({
      code: invite.code,
      fromId: user.id,
      fromName: user.name,
      familyId: invite.familyId,
      familyName: family.name,
      houseId: invite.houseId,
      houseName: house.name,
      jointBooks: house.jointBooks,
    })
    .from(invite)
    .innerJoin(user, eq(user.id, invite.fromUserId))
    .leftJoin(family, eq(family.id, invite.familyId))
    .leftJoin(house, eq(house.id, invite.houseId))
    .leftJoin(resident, eq(resident.userId, invite.fromUserId))
    .where(
      and(
        eq(invite.code, code),
        gt(invite.expiresAt, new Date()),
        // Só quem responde pela casa convida para ela.
        or(isNull(invite.houseId), and(eq(resident.houseId, invite.houseId), eq(resident.isOwner, true))),
      ),
    );
  return row ?? null;
}

/** Troca o link por um convite na minha conta, para comparar as famílias antes de entrar. */
export async function claimInvite(db: Db, userId: string, code: string) {
  const found = await getInvite(db, code);
  if (!found?.familyId) throw new UserError(DEAD_LINK);
  const { familyId, fromId } = found;
  if (fromId === userId) throw new UserError(OWN_LINK);
  if ((await getFamilies(db, userId)).some((f) => f.id === familyId)) throw new UserError("Você já está nessa família.");
  return db.transaction(async (tx) => {
    await spendLink(tx, code);
    const mine = and(eq(familyInvite.familyId, familyId), eq(familyInvite.toUserId, userId));
    await tx.insert(familyInvite).values({ familyId, fromUserId: fromId, toUserId: userId }).onConflictDoNothing();
    return (await tx.select({ id: familyInvite.id }).from(familyInvite).where(mine))[0]!.id;
  });
}

export type Entry = { house?: { name: string; address: string }; sharesBooks?: boolean };

/** Cada link vale para uma pessoa: é apagado quando alguém aceita. Quem ainda não tem casa cria a dela aqui. */
export async function acceptInvite(db: Db, userId: string, code: string, { house: input, sharesBooks = true }: Entry = {}) {
  const found = await getInvite(db, code);
  // O link de casa tem a própria entrada, acceptHouseLink.
  if (!found || found.houseId) throw new UserError(DEAD_LINK);
  if (found.fromId === userId) throw new UserError(OWN_LINK);
  const values = input && !(await getMyHouse(db, userId)) ? houseValues(input) : null;
  return db.transaction(async (tx) => {
    await spendLink(tx, code);
    if (values) await moveTo(tx, userId, (await tx.insert(house).values(values).returning({ id: house.id }))[0]!.id);
    if (found.familyId) {
      await joinFamily(tx, userId, found.familyId, sharesBooks);
    } else {
      await tx.insert(friendship).values(pair(userId, found.fromId)).onConflictDoNothing();
    }
    return found.familyId;
  });
}
