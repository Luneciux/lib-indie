import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { compareFamilies, mergeFamilies, type MergeInput } from "@/lib/merge";
import { getPersonPhoto, setPersonFace } from "@/lib/person-photo";
import * as reads from "@/lib/reading";

let db: Db;

beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db
    .insert(schema.user)
    .values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
});

const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const live = (who: string, name: string, address = "") => lib.setMyHouse(db, who, "", { name, address });
const input = (fromId: string, extra: Partial<MergeInput> = {}): MergeInput => ({
  fromId, name: "Silva", houses: {}, people: {}, me: "", books: [], ...extra,
});

/** A ana e a bia criaram cada uma a sua família, com a mesma casa e gente repetida. */
async function couple() {
  await live("ana", "Nossa casa");
  await live("bia", "Apê", "Rua A, 10");
  const silva = await lib.createFamily(db, "ana", "Silva");
  const souza = await lib.createFamily(db, "bia", "Souza");
  const home = (await lib.getMyHouse(db, "ana"))!.id;
  const apt = (await lib.getMyHouse(db, "bia"))!.id;
  await lib.addPerson(db, "ana", { name: "Bia", inFamily: true, familyId: silva });
  await lib.addPerson(db, "ana", { name: "Vó", inFamily: true, familyId: silva, contact: "1" });
  await lib.addPerson(db, "bia", { name: "Ana", inFamily: true, familyId: souza, houseId: apt });
  await lib.addPerson(db, "bia", { name: "vo", inFamily: true, familyId: souza, address: "Rua B" });
  await lib.addPerson(db, "bia", { name: "Tio Zé", inFamily: true, familyId: souza, houseId: apt });
  await lib.inviteToFamily(db, "ana", silva, "bia");
  const inviteId = (await lib.getNotices(db, "bia")).families[0]!.id;
  return { silva, souza, home, apt, inviteId };
}

test("junta as duas famílias de um casal sem repetir casa, pessoa nem livro", async () => {
  const { silva, souza, home, apt, inviteId } = await couple();
  const kept = await add("ana", "Dom Casmurro");
  const mine = await add("bia", "Dom casmurro");
  const other = await add("bia", "Vidas Secas");
  const ana = (await lib.getPeople(db, "bia")).find((p) => p.name === "Ana")!;
  await lib.lendBook(db, "bia", other, { borrower: `person:${ana.id}` });
  const vo = (await lib.getPeople(db, "bia")).find((p) => p.name === "vo")!;
  await setPersonFace(db, "bia", vo.id, { photo: new Uint8Array([0xff, 0xd8, 0xff, 1]) });
  await reads.saveReview(db, "bia", mine, { answers: { geral: 5 }, comment: "bom" });

  const plan = (await compareFamilies(db, "bia", { inviteId }))!;
  expect(plan).toMatchObject({ whole: true, to: { name: "Silva" }, from: { name: "Souza" } });
  expect(plan.people.map((p) => [p.name, p.suggestion.split(":")[0]])).toEqual([["Ana", "user"], ["Tio Zé", ""], ["vo", "person"]]);
  expect(plan.me.suggestion).not.toBe("");
  expect(plan.repeated).toMatchObject([{ id: mine, keep: kept, owner: "ana" }]);

  await mergeFamilies(db, "bia", { inviteId }, input(souza, {
    name: "Silva Souza",
    houses: { [apt]: home },
    people: Object.fromEntries(plan.people.map((p) => [p.id, p.suggestion])),
    me: plan.me.suggestion,
    books: [mine],
  }));

  // Quem entra não muda o nome da família do outro.
  const families = await lib.getFamilies(db, "bia");
  expect(families.map((f) => [f.id, f.name])).toEqual([[silva, "Silva"]]);
  expect(families[0]!.houses).toMatchObject([{ id: home, name: "Nossa casa", address: "Rua A, 10" }]);
  expect(families[0]!.members.every((m) => m.houseId === home)).toBe(true);
  expect(await db.select().from(schema.house)).toHaveLength(1);
  expect(await db.select().from(schema.family)).toHaveLength(1);
  const people = await lib.getPeople(db, "ana");
  expect(people.map((p) => [p.name, p.contact, p.address, p.houseId])).toEqual([["Tio Zé", "", "", home], ["Vó", "1", "Rua B", null]]);
  // A foto que só um dos cadastros tinha acompanha a pessoa.
  expect(await getPersonPhoto(db, "ana", people[1]!.image!.split("/").pop()!)).not.toBeNull();
  expect((await lib.getShelf(db, "ana")).map((b) => [b.id, b.loan?.borrowerId ?? null])).toEqual([[kept, null], [other, "ana"]]);
  expect(await reads.reviewsOf(db, [kept], ["bia"])).toMatchObject([{ score: 100, comment: "bom" }]);
});

test("sem escolher nada, tudo entra do lado", async () => {
  const { souza, inviteId } = await couple();
  await mergeFamilies(db, "bia", { inviteId }, input(souza));
  const [family] = await lib.getFamilies(db, "ana");
  expect(family!.houses.map((h) => h.name)).toEqual(["Nossa casa", "Apê"]);
  expect(await lib.getPeople(db, "ana")).toHaveLength(5);
});

test("quem mais está na minha família recebe um convite, e a família continua com ele", async () => {
  const { silva, souza, inviteId } = await couple();
  await live("caio", "Casa do Caio");
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "bia", "familia", souza));
  const plan = (await compareFamilies(db, "bia", { inviteId }))!;
  expect(plan).toMatchObject({ whole: false, stay: [{ id: "caio" }] });
  expect(plan.houses.map((h) => h.name)).toEqual(["Apê"]);
  await mergeFamilies(db, "bia", { inviteId }, input(souza));
  expect((await lib.getFamilies(db, "bia")).map((f) => f.id)).toEqual([silva]);
  expect((await lib.getFamilies(db, "caio")).map((f) => f.id)).toEqual([souza]);
  expect((await lib.getNotices(db, "caio")).families).toMatchObject([{ familyName: "Silva" }]);
});

test("junta duas famílias em que já estou, mas não a dos outros", async () => {
  const { silva, souza, inviteId } = await couple();
  await expect(mergeFamilies(db, "caio", { inviteId }, input(souza))).rejects.toThrow("cancelado");
  await expect(mergeFamilies(db, "bia", { familyId: silva }, input(souza))).rejects.toThrow("duas famílias suas");
  await expect(mergeFamilies(db, "bia", { inviteId }, input(souza, { books: [], me: "x" }))).rejects.toThrow("mudou");
  await lib.answerFamilyInvite(db, "bia", inviteId, true);
  await lib.acceptInvite(db, "ana", await lib.createInvite(db, "bia", "familia", souza));
  await mergeFamilies(db, "bia", { familyId: silva }, input(souza));
  // A ana estava nas duas: a repetida some para ela também.
  expect((await lib.getFamilies(db, "ana")).map((f) => f.id)).toEqual([silva]);
});

test("não tira um livro que está emprestado", async () => {
  const { souza, inviteId } = await couple();
  await add("ana", "Dom Casmurro");
  const mine = await add("bia", "Dom Casmurro");
  await lib.lendBook(db, "bia", mine, { borrower: "new", newPerson: { name: "Zeca" } });
  await expect(mergeFamilies(db, "bia", { inviteId }, input(souza, { books: [mine] }))).rejects.toThrow("emprestado");
  expect(await lib.getFamilies(db, "bia")).toHaveLength(1);
});

test("lê, termina e avalia uma vez por obra", async () => {
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  const a = await add("ana", "Vidas Secas");
  const b = await add("bia", "Vidas secas");
  await reads.startReading(db, "ana", a);
  await reads.startReading(db, "ana", a);
  expect(await reads.getReadingNow(db, "bia")).toMatchObject([{ bookId: a, name: "ana" }]);
  expect(await reads.getReadingNow(db, "duda")).toEqual([]);
  await reads.finishReading(db, "ana", a);
  expect(await reads.getReadingNow(db, "ana")).toEqual([]);
  const audio = { type: "audio/webm", data: new Uint8Array([1, 2, 3]) };
  await reads.saveReview(db, "ana", a, { answers: { geral: 5, ritmo: 1, x: 9 }, comment: "", audio });
  await reads.saveReview(db, "ana", b, { answers: { geral: 3 }, comment: "mudei" });
  expect(await reads.reviewsOf(db, [a, b], ["ana", "bia"])).toMatchObject([{ bookId: a, score: 50, comment: "mudei", hasAudio: true }]);
  expect([...(await reads.getReviewAudio(db, "bia", "ana", a))!.data]).toEqual([1, 2, 3]);
  expect(await reads.getReviewAudio(db, "duda", "ana", a)).toBeNull();
  await expect(reads.saveReview(db, "ana", a, { answers: {}, comment: "" })).resolves.toBeUndefined();
  await expect(reads.saveReview(db, "duda", a, { answers: { geral: 5 }, comment: "" })).rejects.toThrow("não encontrado");
});

test("junta duas casas repetidas; com outras contas nas duas, só depois do aceite", async () => {
  await live("ana", "Nossa casa");
  await live("bia", "Apê", "Rua A, 10");
  await live("caio", "Casa do Caio");
  const silva = await lib.createFamily(db, "ana", "Silva");
  for (const who of ["bia", "caio"]) {
    await lib.inviteToFamily(db, "ana", silva, who);
    await lib.answerFamilyInvite(db, who, (await lib.getNotices(db, who)).families[0]!.id, true);
  }
  const home = async (who: string) => (await lib.getMyHouse(db, who))!;
  const [ana, bia, caio] = [await home("ana"), await home("bia"), await home("caio")];
  await lib.addPerson(db, "ana", { name: "Vó", inFamily: true, familyId: silva, houseId: ana.id });

  // Casa sem conta nenhuma entra na minha direto. O nome é o escolhido.
  await lib.addHouse(db, "ana", silva, { name: "Repetida", address: "Rua Z" });
  const spare = (await lib.getFamilies(db, "ana"))[0]!.houses.find((h) => h.name === "Repetida")!;
  expect(await lib.joinHouses(db, "bia", { houseId: spare.id, otherId: bia.id, name: "Lar" })).toEqual([]);
  // A ana mora em outra casa: ela precisa aceitar, e leva quem está na dela.
  expect(await lib.joinHouses(db, "bia", { houseId: ana.id, otherId: bia.id, name: "X" })).toEqual(["ana"]);
  await lib.answerHouseInvite(db, "ana", bia.id, true, true);
  expect(await home("ana")).toMatchObject({ id: bia.id, name: "Lar", address: "Rua A, 10" });
  const houses = async () => (await lib.getFamilies(db, "ana"))[0]!.houses.map((h) => h.name);
  expect(await houses()).toEqual(["Lar", "Casa do Caio"]);
  expect((await lib.getPeople(db, "ana"))[0]).toMatchObject({ name: "Vó", houseId: bia.id });

  // A bia responde pela casa: só ela junta com a do Caio, e ele precisa aceitar.
  await lib.addPerson(db, "caio", { name: "Tia", inFamily: true, familyId: silva, houseId: caio.id });
  await expect(lib.joinHouses(db, "ana", { houseId: caio.id, otherId: bia.id, name: "X" })).rejects.toThrow("Só bia");
  expect(await lib.joinHouses(db, "bia", { houseId: caio.id, otherId: bia.id, name: "X" })).toEqual(["caio"]);
  expect((await home("caio")).id).toBe(caio.id);
  const notice = await lib.getNotices(db, "caio");
  expect(notice).toMatchObject({ houses: [{ id: bia.id, merge: true }], myHouse: { id: caio.id } });
  await lib.answerHouseInvite(db, "caio", bia.id, true, true);
  expect(await houses()).toEqual(["Lar"]);
  expect((await lib.getPeople(db, "caio")).map((p) => p.houseId)).toEqual([bia.id, bia.id]);
});

test("não junta casa de fora da família, nem as de outras pessoas sem elas", async () => {
  await live("ana", "A");
  await live("bia", "B");
  await live("caio", "C");
  await live("duda", "D");
  const silva = await lib.createFamily(db, "ana", "Silva");
  const id = async (who: string) => (await lib.getMyHouse(db, who))!.id;
  const join = async (x: string, y: string) => lib.joinHouses(db, "ana", { houseId: await id(x), otherId: await id(y), name: "N" });
  await expect(join("ana", "duda")).rejects.toThrow("mesma família");
  for (const who of ["bia", "caio"]) {
    await lib.inviteToFamily(db, "ana", silva, who);
    await lib.answerFamilyInvite(db, who, (await lib.getNotices(db, who)).families[0]!.id, true);
  }
  await expect(join("bia", "caio")).rejects.toThrow("responsável por uma delas");
});

test("toda porta de entrada leva à comparação: link e convite para a casa", async () => {
  await live("ana", "Nossa casa");
  await live("bia", "Apê");
  const silva = await lib.createFamily(db, "ana", "Silva");
  const souza = await lib.createFamily(db, "bia", "Souza");

  // O link vira um convite, e um convite que já esperava é reaproveitado.
  await lib.inviteToFamily(db, "ana", silva, "bia");
  await expect(lib.inviteToFamily(db, "ana", silva, "bia")).rejects.toThrow("esperando resposta");
  const { code } = { code: await lib.createInvite(db, "ana", "familia", silva) };
  const inviteId = await lib.claimInvite(db, "bia", code);
  expect((await lib.getNotices(db, "bia")).families.map((f) => f.id)).toEqual([inviteId]);
  expect(await compareFamilies(db, "bia", { inviteId })).toMatchObject({ to: { id: silva }, from: { id: souza } });
  await expect(lib.claimInvite(db, "bia", code)).rejects.toThrow("já foi usado");

  // Convite da casa e da mesma família: um aviso só. Recusar a casa deixa o da família.
  await lib.inviteToHouse(db, "ana", "bia");
  const home = (await lib.getMyHouse(db, "ana"))!.id;
  expect(await lib.getNotices(db, "bia")).toMatchObject({ count: 1, families: [], houses: [{ id: home }] });
  await lib.answerHouseInvite(db, "bia", home, false);
  expect(await lib.getNotices(db, "bia")).toMatchObject({ count: 1, families: [{ id: inviteId }] });

  await lib.inviteToHouse(db, "ana", "bia");
  const both = await lib.answerHouseInvite(db, "bia", home, true, true);
  expect(both).toEqual({ from: souza, to: silva });
  expect((await lib.getNotices(db, "bia")).count).toBe(0);
  const plan = await compareFamilies(db, "bia", { familyId: both!.to }, both!.from);
  expect(plan).toMatchObject({ whole: true, houses: [] });
  await mergeFamilies(db, "bia", { familyId: silva }, input(souza));
  expect((await lib.getFamilies(db, "ana")).map((f) => [f.members.length, f.houses.length])).toEqual([[2, 1]]);
});

test("marca e desmarca vários como lidos, uma vez por obra", async () => {
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  const duna = await add("ana", "Duna");
  const copy = await add("bia", "Duna");
  const iracema = await add("ana", "Iracema");
  const vidas = await add("ana", "Vidas Secas");
  const other = await add("duda", "Helena");
  const state = async () =>
    Object.fromEntries((await reads.getReadShelf(db, "ana")).map((b) => [b.title, [b.read, b.reading]]));
  await reads.startReading(db, "ana", copy);
  await reads.saveReview(db, "ana", vidas, { answers: { geral: 5 }, comment: "" });
  expect(await state()).toEqual({ Duna: [false, true], Iracema: [false, false], "Vidas Secas": [true, false] });

  await reads.setRead(db, "ana", [duna, iracema, other, "x"], []);
  await reads.setRead(db, "ana", [duna, iracema], []);
  expect(await state()).toEqual({ Duna: [true, false], Iracema: [true, false], "Vidas Secas": [true, false] });
  const rows = await db.select().from(schema.reading);
  expect(rows.map((r) => r.bookId).sort()).toEqual([copy, iracema].sort());

  await reads.setRead(db, "ana", [], [duna, vidas]);
  // Quem avaliou continua como lido.
  expect(await state()).toEqual({ Duna: [false, false], Iracema: [true, false], "Vidas Secas": [true, false] });
});

test("lido sem avaliação fica aguardando, e avaliar tira da fila", async () => {
  const [duna, iracema] = [await add("ana", "Duna"), await add("ana", "Iracema")];
  const other = await add("duda", "Helena");
  const lists = async () => {
    const shelf = await reads.getReadShelf(db, "ana");
    return [reads.readingOf(shelf), reads.toReview(shelf)].map((l) => l.map((b) => b.title));
  };
  await reads.startMany(db, "ana", [duna, iracema, other]);
  await reads.startMany(db, "ana", [duna]);
  expect((await lists())[0]!.sort()).toEqual(["Duna", "Iracema"]);
  await reads.finishReading(db, "ana", duna);
  expect(await lists()).toEqual([["Iracema"], ["Duna"]]);
  await reads.saveReview(db, "ana", duna, { answers: { geral: 4 }, comment: "" });
  expect(await lists()).toEqual([["Iracema"], []]);
});
