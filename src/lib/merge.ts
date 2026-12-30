import { and, eq, inArray, isNull, ne, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  book, bookSetItem,
  family,
  familyHouse,
  familyInvite,
  familyMember,
  house,
  listItem,
  loan,
  person,
  personPhoto,
  reading,
  readYear,
  resident,
  review,
  reviewAudio,
  essay,
} from "@/db/schema";
import {
  askHouse,
  clean,
  dropEmptyHouses,
  getFamilies,
  getHouseOwner,
  getMyHouse,
  isUuid,
  joinFamily,
  leave,
  moveTo,
  notHiddenFrom,
  requireOwner,
  UserError,
  withPeople,
  type Tx,
} from "./library";
import { sameWork, titleKey } from "./title";

// Juntar duas famílias: a minha (from) entra na outra (to), que pode ser uma em que já estou
// ou uma que me convidou. Quem mais está na minha não é levado junto: recebe um convite e decide.

export type MergeTarget = { inviteId: string } | { familyId: string };

const bookColumns = { id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl, ownerId: book.ownerId };

/** O que cada lado tem e o que parece repetido. Null se o convite ou a família não valem mais. */
export async function compareFamilies(db: Db, userId: string, target: MergeTarget, fromId?: string) {
  const mine = await getFamilies(db, userId);
  let toRow: { id: string; name: string } | undefined;
  if ("inviteId" in target) {
    if (!isUuid(target.inviteId)) return null;
    [toRow] = await db
      .select({ id: family.id, name: family.name })
      .from(familyInvite)
      .innerJoin(family, eq(family.id, familyInvite.familyId))
      .where(and(eq(familyInvite.id, target.inviteId), eq(familyInvite.toUserId, userId)));
  } else toRow = mine.find((f) => f.id === target.familyId);
  if (!toRow) return null;

  const choices = mine.filter((f) => f.id !== toRow.id);
  const from = fromId ? choices.find((f) => f.id === fromId) : choices[0];
  if (!from) return null;
  const to = (await withPeople(db, [{ id: toRow.id, name: toRow.name }]))[0]!;

  const stay = from.members.filter((m) => m.id !== userId && !to.members.some((x) => x.id === m.id));
  // Se ninguém fica para trás, a minha família deixa de existir e tudo dela vem junto.
  const whole = stay.length === 0;
  const me = from.members.find((m) => m.id === userId)!;
  const [people, books] = await Promise.all([
    db
      .select()
      .from(person)
      .where(and(eq(person.inFamily, true), inArray(person.familyId, [from.id, to.id])))
      .orderBy(person.name),
    db
      .select(bookColumns)
      .from(book)
      .where(
        and(
          inArray(book.ownerId, [...new Set([userId, ...to.members.map((m) => m.id)])]),
          notHiddenFrom(userId),
        ),
      )
      .orderBy(book.title),
  ]);
  const myBooks = books.filter((b) => b.ownerId === userId);
  const theirBooks = books.filter((b) => b.ownerId !== userId);
  const lent = new Set(
    myBooks.length
      ? (
          await db
            .select({ id: loan.bookId })
            .from(loan)
            .where(and(isNull(loan.returnedAt), inArray(loan.bookId, myBooks.map((b) => b.id))))
        ).map((l) => l.id)
      : [],
  );

  const theirPeople = people.filter((p) => p.familyId === to.id);
  const others = to.members.filter((m) => m.id !== userId);
  const same = <T extends { name: string }>(name: string, all: T[]) => all.find((x) => titleKey(x.name) === titleKey(name));
  return {
    /** Só o dono de uma família muda o nome dela. */
    canRename: to.members.some((m) => m.id === userId && m.role === "dono"),
    to: { id: to.id, name: to.name, members: others, houses: to.houses, people: theirPeople, bookCount: theirBooks.length },
    from: { id: from.id, name: from.name },
    choices: choices.map(({ id, name }) => ({ id, name })),
    stay,
    whole,
    me: { ...me, suggestion: same(me.name, theirPeople)?.id ?? "" },
    houses: from.houses
      .filter((h) => (whole || h.id === me.houseId) && !to.houses.some((x) => x.id === h.id))
      .map((h) => ({ ...h, isMine: h.id === me.houseId, suggestion: same(h.name, to.houses)?.id ?? "" })),
    people: people
      .filter((p) => p.familyId === from.id && (whole || p.ownerId === userId))
      .map((p) => {
        const account = same(p.name, others);
        const saved = same(p.name, theirPeople);
        return {
          id: p.id,
          name: p.name,
          houseId: p.houseId,
          suggestion: account ? `user:${account.id}` : saved ? `person:${saved.id}` : "",
        };
      }),
    bookCount: myBooks.length,
    repeated: myBooks.flatMap((b) => {
      const twin = theirBooks.find((t) => sameWork(t, b));
      if (!twin) return [];
      const owner = to.members.find((m) => m.id === twin.ownerId)!.name;
      return [{ id: b.id, title: b.title, author: b.author, coverUrl: b.coverUrl, keep: twin.id, owner, lent: lent.has(b.id) }];
    }),
  };
}

export type Comparison = NonNullable<Awaited<ReturnType<typeof compareFamilies>>>;

export type MergeInput = {
  fromId: string;
  name: string;
  /** Minha casa => casa da outra família que é a mesma. */
  houses: Record<string, string>;
  /** Pessoa sem conta da minha família => "user:<id>" ou "person:<id>" que é a mesma na outra. */
  people: Record<string, string>;
  /** Cadastro sem conta da outra família que na verdade sou eu. */
  me: string;
  /** Livros meus que são o mesmo exemplar de alguém de lá. Os meus saem. */
  books: string[];
};

/** Troca um cadastro sem conta por uma conta ou por outro cadastro. O histórico acompanha. */
async function absorb(tx: Tx, personId: string, into: { userId: string; name: string } | { personId: string }) {
  if ("userId" in into) {
    const own = tx.select({ id: book.id }).from(book).where(eq(book.ownerId, into.userId));
    // O livro que "estava com" o próprio dono já voltou para casa.
    await tx
      .update(loan)
      .set({ returnedAt: new Date() })
      .where(and(eq(loan.personId, personId), isNull(loan.returnedAt), inArray(loan.bookId, own)));
    await tx
      .update(loan)
      .set({ personId: null, borrowerId: into.userId, borrowerName: into.name })
      .where(and(eq(loan.personId, personId), notInArray(loan.bookId, own)));
  } else {
    const [[old], [kept]] = await Promise.all([
      tx.select().from(person).where(eq(person.id, personId)),
      tx.select().from(person).where(eq(person.id, into.personId)),
    ]);
    if (old && kept) {
      if (!kept.image) await tx.update(personPhoto).set({ personId: kept.id }).where(eq(personPhoto.personId, old.id));
      await tx
        .update(person)
        .set({ contact: kept.contact || old.contact, address: kept.address || old.address, image: kept.image ?? old.image })
        .where(eq(person.id, kept.id));
    }
    await tx.update(loan).set({ personId: into.personId }).where(eq(loan.personId, personId));
  }
  await tx.delete(person).where(eq(person.id, personId));
}

/** Quem foi cadastrado sem conta na casa, para a pessoa que chega dizer se é uma delas. */
export async function savedIn(db: Db, houseId: string) {
  return db.select({ id: person.id, name: person.name }).from(person).where(eq(person.houseId, houseId)).orderBy(person.name);
}

/** O cadastro sem conta da minha casa sou eu: o histórico passa para a minha conta. */
export async function claimPerson(db: Db, user: { id: string; name: string }, personId: string) {
  const home = await getMyHouse(db, user.id);
  if (!home || !(await savedIn(db, home.id)).some((p) => p.id === personId)) return;
  await db.transaction((tx) => absorb(tx, personId, { userId: user.id, name: user.name }));
}

/** Fica só com um dos exemplares: listas, leituras, notas e histórico passam para ele. */
export async function dropCopy(tx: Tx, mine: string, keep: string) {
  const [items, readings, reviews, years] = await Promise.all([
    tx.select().from(listItem).where(eq(listItem.bookId, mine)),
    tx.select().from(reading).where(eq(reading.bookId, mine)),
    tx.select().from(review).where(eq(review.bookId, mine)),
    tx.select().from(readYear).where(eq(readYear.bookId, mine)),
  ]);
  if (years.length) await tx.insert(readYear).values(years.map((y) => ({ ...y, bookId: keep }))).onConflictDoNothing();
  if (items.length) await tx.insert(listItem).values(items.map((i) => ({ ...i, bookId: keep }))).onConflictDoNothing();
  if (readings.length)
    await tx.insert(reading).values(readings.map(({ id: _, ...r }) => ({ ...r, bookId: keep }))).onConflictDoNothing();
  for (const r of reviews) {
    const moved = await tx
      .insert(review)
      .values({ ...r, bookId: keep })
      .onConflictDoNothing()
      .returning({ userId: review.userId });
    if (moved.length)
      await tx
        .update(reviewAudio)
        .set({ bookId: keep })
        .where(and(eq(reviewAudio.userId, r.userId), eq(reviewAudio.bookId, mine)));
  }
  const essays = await tx.select().from(essay).where(eq(essay.bookId, mine));
  if (essays.length) await tx.insert(essay).values(essays.map((e) => ({ ...e, bookId: keep }))).onConflictDoNothing();
  // O lugar no box ou na série também passa, se o que fica ainda não está em um.
  const [kept] = await tx.select().from(bookSetItem).where(eq(bookSetItem.bookId, keep));
  if (!kept) await tx.update(bookSetItem).set({ bookId: keep }).where(eq(bookSetItem.bookId, mine));
  await tx.update(loan).set({ bookId: keep }).where(eq(loan.bookId, mine));
  await tx.delete(book).where(eq(book.id, mine));
}

export async function mergeFamilies(db: Db, userId: string, target: MergeTarget, input: MergeInput) {
  const plan = await compareFamilies(db, userId, target, input.fromId);
  if (!plan) throw new UserError("inviteId" in target ? "Este convite foi cancelado." : "Escolha duas famílias suas.");
  const name = clean(input.name, 80);
  if (!name) throw new UserError("Dê um nome para a família.");

  // A minha família deixa de existir: isso é decisão do dono dela.
  if (plan.whole) await requireOwner(db, userId, plan.from.id);

  // Só vale o que a comparação mostrou.
  const houses = new Map<string, string>();
  for (const h of plan.houses) {
    const same = input.houses[h.id];
    if (!same) continue;
    if (!plan.to.houses.some((x) => x.id === same)) throw new UserError("Essa casa mudou. Recarregue a página.");
    houses.set(h.id, same);
  }
  const people = plan.people.flatMap((p) => {
    const same = input.people[p.id];
    if (!same) return [];
    const account = plan.to.members.find((m) => `user:${m.id}` === same);
    const saved = plan.to.people.find((x) => `person:${x.id}` === same);
    if (!account && !saved) throw new UserError("Essa pessoa mudou. Recarregue a página.");
    return [{ id: p.id, into: account ? { userId: account.id, name: account.name } : { personId: saved!.id } }];
  });
  if (input.me && !plan.to.people.some((p) => p.id === input.me)) throw new UserError("Essa pessoa mudou. Recarregue a página.");
  const books = plan.repeated.filter((b) => input.books.includes(b.id));
  const busy = books.find((b) => b.lent);
  if (busy) throw new UserError(`${busy.title} está emprestado. Dê baixa antes de tirar o seu.`);

  // Morar em uma casa que já tem gente depende do responsável por ela. Se foi ele quem convidou, já aceitou.
  const [invited] =
    "inviteId" in target
      ? await db.select({ from: familyInvite.fromUserId }).from(familyInvite).where(eq(familyInvite.id, target.inviteId))
      : [];
  const home = plan.me.houseId;
  const wanted = home ? houses.get(home) : undefined;
  const owner = wanted ? await getHouseOwner(db, wanted) : null;
  const asks = owner && owner.id !== invited?.from ? wanted : undefined;
  if (home && asks) houses.delete(home);

  await db.transaction(async (tx) => {
    const { id: to } = plan.to;
    const { id: from } = plan.from;
    if ("inviteId" in target) {
      const invited = await tx
        .delete(familyInvite)
        .where(and(eq(familyInvite.id, target.inviteId), eq(familyInvite.toUserId, userId)))
        .returning({ id: familyInvite.id });
      if (!invited.length) throw new UserError("Este convite foi cancelado.");
      await joinFamily(tx, userId, to);
    }

    // Quem viraria o cadastro que sou eu vira a minha conta, porque esse cadastro sai.
    for (const p of people)
      await absorb(tx, p.id, "personId" in p.into && p.into.personId === input.me ? { userId, name: plan.me.name } : p.into);
    if (input.me) await absorb(tx, input.me, { userId, name: plan.me.name });

    // As casas que são a mesma viram uma só. As outras entram do lado.
    const moving = plan.houses.map((h) => h.id);
    const coming = moving.filter((id) => !houses.has(id));
    if (coming.length)
      await tx.insert(familyHouse).values(coming.map((houseId) => ({ familyId: to, houseId }))).onConflictDoNothing();
    for (const p of plan.people) {
      const stays = !p.houseId || moving.includes(p.houseId) || plan.to.houses.some((h) => h.id === p.houseId);
      if (stays) {
        const same = p.houseId ? houses.get(p.houseId) : undefined;
        await tx.update(person).set({ familyId: to, ...(same && { houseId: same }) }).where(eq(person.id, p.id));
        continue;
      }
      // A casa onde a pessoa mora não veio: ela guarda o endereço.
      const [home] = await tx.select().from(house).where(eq(house.id, p.houseId!));
      await tx
        .update(person)
        .set({ familyId: to, houseId: null, address: sql`coalesce(nullif(${person.address}, ''), ${home?.address ?? ""})` })
        .where(eq(person.id, p.id));
    }

    if (plan.whole)
      // Quem já está nas duas não perde nada: tudo que era daqui agora está na outra.
      await tx.delete(familyMember).where(and(eq(familyMember.familyId, from), ne(familyMember.userId, userId)));
    else
      await tx
        .insert(familyInvite)
        .values(plan.stay.map((m) => ({ familyId: to, fromUserId: userId, toUserId: m.id })))
        .onConflictDoNothing();
    await leave(tx, userId, from);

    for (const [old, same] of houses) {
      const [before] = await tx.select().from(house).where(eq(house.id, old));
      if (before?.address)
        await tx.update(house).set({ address: before.address }).where(and(eq(house.id, same), eq(house.address, "")));
      if (old === plan.me.houseId) await moveTo(tx, userId, same);
      // A casa antiga só continua na família se alguém dela ainda morar lá.
      const left = await tx
        .select({ id: resident.userId })
        .from(resident)
        .innerJoin(familyMember, and(eq(familyMember.userId, resident.userId), eq(familyMember.familyId, to)))
        .where(eq(resident.houseId, old));
      if (!left.length) await tx.delete(familyHouse).where(and(eq(familyHouse.familyId, to), eq(familyHouse.houseId, old)));
    }
    if (houses.size) await dropEmptyHouses(tx, [...houses.keys()]);
    if (asks) await askHouse(tx, userId, asks, true);

    for (const b of books) await dropCopy(tx, b.id, b.keep);
    if (plan.canRename) await tx.update(family).set({ name }).where(eq(family.id, to));
  });
  return plan.to.id;
}
