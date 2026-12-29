import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { answerHouseRequest, removeResident } from "@/lib/house-owner";
import * as lib from "@/lib/library";
import { saveProfile } from "@/lib/profile";
import * as setup from "@/lib/setup";

let db: Db;
let silva = "";

const live = (who: string, name: string) => lib.setMyHouse(db, who, "", { name, address: "" });
const add = (owner: string, title: string) => lib.addBooks(db, owner, [{ title }]);
const titles = async (who: string) => (await lib.getShelf(db, who)).map((b) => b.title);
const families = async (who: string) => (await lib.getFamilies(db, who)).map((f) => f.name);

/** A ana é dona da família Silva e a bia é membro dela, em outra casa. O caio e a duda acabaram de criar a conta. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  await live("ana", "Casa");
  await live("bia", "Da Bia");
  silva = await lib.createFamily(db, "ana", "Silva");
  await lib.inviteToFamily(db, "ana", silva, "bia");
  await lib.answerFamilyInvite(db, "bia", (await lib.getNotices(db, "bia")).families[0]!.id, true);
  await add("ana", "Dom Casmurro");
});

test("quem já tem casa continua como estava, e quem chegou agora precisa escolher", async () => {
  expect(await setup.getSetup(db, "ana")).toMatchObject({ ready: true, solo: false, hasHouse: true, hasFamily: true, alone: false });
  expect(await setup.getSetup(db, "caio")).toMatchObject({ ready: false, solo: false, hasHouse: false, alone: true });
});

test("só o catálogo: usa sem casa, e editar o perfil não muda isso", async () => {
  await setup.setSolo(db, "caio", true);
  await add("caio", "Vidas Secas");
  await saveProfile(db, "caio", { name: "Caio", about: "oi" });
  expect(await setup.getSetup(db, "caio")).toMatchObject({ ready: true, solo: true });
  expect(await titles("caio")).toEqual(["Vidas Secas"]);
  const [mine] = await lib.getShelf(db, "caio");
  await lib.lendBook(db, "caio", mine!.id, { borrower: "new", newPerson: { name: "Zé" } });
  expect((await lib.getBook(db, "caio", mine!.id))!.loan!.borrowerName).toBe("Zé");
  expect(await lib.getMyHouse(db, "caio")).toBeNull();
});

test("quem divide a estante não liga o modo, e quem mora só liga sem perder a casa", async () => {
  await expect(setup.setSolo(db, "ana", true)).rejects.toThrow("divide a estante");
  await live("caio", "Do Caio");
  await setup.setSolo(db, "caio", true);
  expect(await setup.isSolo(db, "caio")).toBe(true);
  expect((await lib.getMyHouse(db, "caio"))!.name).toBe("Do Caio");
  // Alguém passa a morar com ele: a aba Família volta.
  await lib.inviteToHouse(db, "caio", "duda");
  await lib.answerHouseInvite(db, "duda", (await lib.getMyHouse(db, "caio"))!.id, true);
  expect(await setup.isSolo(db, "caio")).toBe(false);
});

test("criar a casa desliga o modo e leva os livros", async () => {
  await setup.setSolo(db, "caio", true);
  await add("caio", "Vidas Secas");
  await live("caio", "Do Caio");
  expect(await setup.getSetup(db, "caio")).toMatchObject({ solo: false, hasHouse: true });
  expect(await titles("caio")).toEqual(["Vidas Secas"]);
});

test("pede para morar com alguém e entra na casa e na família dela", async () => {
  await setup.setSolo(db, "caio", true);
  await add("caio", "Vidas Secas");
  await setup.askToJoin(db, "caio", "ana", true);
  expect(await setup.getMyAsks(db, "caio")).toEqual({ houseOwner: "ana", families: [] });
  expect(await titles("caio")).toEqual(["Vidas Secas"]);
  const [request] = (await lib.getNotices(db, "ana")).requests;
  expect(request).toMatchObject({ id: "caio", newcomer: true });
  await answerHouseRequest(db, "ana", "caio", true);
  expect((await lib.getMyHouse(db, "caio"))!.name).toBe("Casa");
  expect(await families("caio")).toEqual(["Silva"]);
  expect(await titles("caio")).toEqual(["Dom Casmurro", "Vidas Secas"]);
  expect(await setup.isSolo(db, "caio")).toBe(false);

  // Tirado da casa e da família, escolhe de novo, com os livros.
  await removeResident(db, "ana", "caio", true);
  expect((await setup.getSetup(db, "caio")).ready).toBe(false);
  expect(await titles("caio")).toEqual(["Vidas Secas"]);
});

test("quem já tem família e pede para morar em outra casa não entra em outras famílias", async () => {
  await live("duda", "Da Duda");
  await lib.createFamily(db, "duda", "Souza");
  await setup.askToJoin(db, "duda", "ana", true);
  expect((await lib.getNotices(db, "ana")).requests[0]).toMatchObject({ newcomer: false });
  await answerHouseRequest(db, "ana", "duda", true);
  expect(await families("duda")).toEqual(["Souza"]);
});

test("pede para entrar na família: só quem administra aceita, e em uma família sua", async () => {
  await setup.askToJoin(db, "caio", "bia", false);
  await setup.askToJoin(db, "caio", "bia", false);
  const notices = await lib.getNotices(db, "bia");
  expect(notices).toMatchObject({ count: 1, adminOf: [] });
  await expect(setup.answerFamilyRequest(db, "bia", "caio", silva)).rejects.toThrow("Só o dono");
  await expect(setup.answerFamilyRequest(db, "ana", "caio", silva)).rejects.toThrow("cancelado");
  expect(await families("caio")).toEqual([]);

  await setup.askToJoin(db, "caio", "ana", false);
  expect((await lib.getNotices(db, "ana")).adminOf).toEqual([{ id: silva, name: "Silva" }]);
  await expect(setup.answerFamilyRequest(db, "duda", "caio", silva)).rejects.toThrow("não está nessa família");
  await setup.answerFamilyRequest(db, "ana", "caio", silva);
  expect(await families("caio")).toEqual(["Silva"]);
  // Falta dizer onde mora.
  expect(await setup.getSetup(db, "caio")).toMatchObject({ ready: false, hasFamily: true });
});

test("recusar e cancelar apagam o pedido, sem juntar ninguém", async () => {
  await setup.askToJoin(db, "caio", "ana", false);
  await setup.answerFamilyRequest(db, "ana", "caio", null);
  await setup.askToJoin(db, "duda", "ana", false);
  await setup.cancelFamilyRequest(db, "duda", "ana");
  expect((await lib.getNotices(db, "ana")).count).toBe(0);
  expect([await families("caio"), await families("duda")]).toEqual([[], []]);
  await expect(setup.askToJoin(db, "caio", "caio", false)).rejects.toThrow("é a sua");
  await expect(setup.askToJoin(db, "caio", "duda", true)).rejects.toThrow("não tem uma casa");
});

test("link de amizade não pede casa", async () => {
  const code = await lib.createInvite(db, "ana", "amigo");
  expect(await lib.acceptInvite(db, "caio", code)).toBeNull();
  expect((await lib.getFriends(db, "caio")).map((f) => f.id)).toEqual(["ana"]);
  expect((await setup.getSetup(db, "caio")).ready).toBe(false);
});
