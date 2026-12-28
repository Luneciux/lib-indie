import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { friendsOfMine } from "@/lib/friends";
import { setAdmin } from "@/lib/family-roles";
import * as owners from "@/lib/house-owner";
import * as lib from "@/lib/library";
import { claimPerson, compareFamilies, mergeFamilies, savedIn } from "@/lib/merge";

let db: Db;
let silva = "";
let home = "";

const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const live = (who: string, name: string, address = "") => lib.setMyHouse(db, who, "", { name, address });
const titles = async (who: string) => (await lib.getShelf(db, who)).map((b) => b.title);
const ownerOf = async (houseId: string) => (await lib.getHouseOwner(db, houseId))?.id;
const enter = async (who: string, from: string, family: string) => {
  await lib.inviteToFamily(db, from, family, who);
  await lib.answerFamilyInvite(db, who, (await lib.getNotices(db, who)).families[0]!.id, true);
};

/** A ana responde pela casa, a bia mora com ela e o caio é da família, em outra casa. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  const accounts = ["duda", "caio", "bia", "ana"];
  await db.insert(schema.user).values(
    accounts.map((id, i) => ({ id, name: id, email: `${id}@example.com`, createdAt: new Date(2026, 0, i + 1) })),
  );
  await live("ana", "Casa", "Rua A");
  await live("caio", "Do Caio");
  await live("bia", "Kitnet");
  silva = await lib.createFamily(db, "ana", "Silva");
  await enter("caio", "ana", silva);
  home = (await lib.getMyHouse(db, "ana"))!.id;
  await lib.inviteToHouse(db, "ana", "bia");
  await lib.answerHouseInvite(db, "bia", home, true);
});

test("quem cria responde pela casa, e só ela edita, convida e tira", async () => {
  expect(await ownerOf(home)).toBe("ana");
  await expect(lib.updateHouse(db, "bia", home, { name: "X", address: "" })).rejects.toThrow("Só ana");
  await expect(lib.updateHouse(db, "caio", home, { name: "X", address: "" })).rejects.toThrow("Só ana");
  await expect(lib.inviteToHouse(db, "bia", "duda")).rejects.toThrow("Só ana");
  await expect(owners.removeResident(db, "bia", "ana", true)).rejects.toThrow("Só ana");
  await expect(owners.removeResident(db, "caio", "bia", true)).rejects.toThrow("mora com você");
  await expect(owners.removeResident(db, "ana", "caio", true)).rejects.toThrow("mora com você");
  await expect(owners.removeResident(db, "ana", "ana", true)).rejects.toThrow("mora com você");
  await expect(owners.passHouse(db, "ana", "caio")).rejects.toThrow("mora com você");

  await owners.passHouse(db, "ana", "bia");
  expect(await ownerOf(home)).toBe("bia");
  await expect(lib.updateHouse(db, "ana", home, { name: "X", address: "" })).rejects.toThrow("Só bia");
  // Quem se muda deixa a casa com quem ficou, e responde pela nova.
  await live("bia", "Nova");
  expect(await ownerOf(home)).toBe("ana");
  expect(await ownerOf((await lib.getMyHouse(db, "bia"))!.id)).toBe("bia");
});

test("tira da casa sem perder os livros, só da casa ou também da família", async () => {
  const id = await add("bia", "Da Bia");
  await owners.removeResident(db, "ana", "bia", false);
  expect(await lib.getMyHouse(db, "bia")).toBeNull();
  expect(await titles("ana")).toEqual(["Da Bia"]);
  await lib.inviteToHouse(db, "ana", "bia");
  await lib.answerHouseInvite(db, "bia", home, true);
  await lib.addPerson(db, "bia", { name: "Tia", inFamily: true, familyId: silva, houseId: home });

  await owners.removeResident(db, "ana", "bia", true);
  expect(await titles("ana")).toEqual([]);
  expect(await titles("bia")).toEqual(["Da Bia"]);
  expect(await lib.getFamilies(db, "bia")).toEqual([]);
  expect((await lib.getPeople(db, "bia")).map((p) => [p.name, p.houseId, p.address])).toEqual([["Tia", null, "Rua A"]]);
  expect((await lib.getFamily(db, "ana"))!.houses.map((h) => h.name)).toContain("Casa");
  await live("bia", "Recomeço");
  expect((await lib.getBook(db, "bia", id))!.houseOwner?.id).toBe("bia");
});

test("a casa sai da outra família de quem foi tirado", async () => {
  const souza = await lib.createFamily(db, "duda", "Souza");
  await enter("bia", "duda", souza);
  expect((await lib.getFamily(db, "duda"))!.houses.map((h) => h.name)).toEqual(["Casa"]);
  await owners.removeResident(db, "ana", "bia", false);
  expect((await lib.getFamily(db, "duda"))!.houses).toEqual([]);
  expect((await lib.getFamily(db, "ana"))!.houses.map((h) => h.id)).toContain(home);
});

test("livro escondido pelo responsável só aparece para a casa", async () => {
  const id = await add("bia", "Da Bia");
  await expect(owners.setHouseOnly(db, "bia", id, true)).rejects.toThrow("responsável");
  await expect(owners.setHouseOnly(db, "caio", id, true)).rejects.toThrow("responsável");
  await owners.setHouseOnly(db, "ana", id, true);
  expect(await titles("ana")).toEqual(["Da Bia"]);
  expect(await titles("bia")).toEqual(["Da Bia"]);
  expect(await titles("caio")).toEqual([]);
  expect(await lib.getBook(db, "caio", id)).toBeNull();
  await lib.acceptInvite(db, "duda", await lib.createInvite(db, "bia", "amigo"));
  expect((await friendsOfMine(db, "duda"))[0]!.books).toEqual([]);

  // Escondido pelo próprio dono, nem o responsável vê.
  await lib.setPrivacy(db, "bia", id, "escondido");
  await expect(owners.setHouseOnly(db, "ana", id, false)).rejects.toThrow("não encontrado");
  await lib.setPrivacy(db, "bia", id, "aberto");
  await owners.setHouseOnly(db, "ana", id, false);
  expect(await titles("caio")).toEqual(["Da Bia"]);
});

test("para morar em casa com gente, o responsável precisa aceitar", async () => {
  expect(await lib.setMyHouse(db, "caio", home, { name: "", address: "" })).toBe("ana");
  expect((await lib.getMyHouse(db, "caio"))!.name).toBe("Do Caio");
  expect((await lib.getNotices(db, "bia")).requests).toEqual([]);
  expect(await lib.getNotices(db, "ana")).toMatchObject({ count: 1, requests: [{ id: "caio", houseName: "Casa" }] });
  await expect(owners.answerHouseRequest(db, "bia", "caio", true)).rejects.toThrow("Só ana");
  await owners.answerHouseRequest(db, "ana", "caio", false);
  await expect(owners.answerHouseRequest(db, "ana", "caio", true)).rejects.toThrow("cancelado");
  await lib.setMyHouse(db, "caio", home, { name: "", address: "" });
  await owners.answerHouseRequest(db, "ana", "caio", true);
  expect((await lib.getMyHouse(db, "caio"))!.id).toBe(home);
  expect(await owners.getMyHouseRequest(db, "caio")).toBeNull();
  expect(await ownerOf(home)).toBe("ana");
});

test("juntar famílias não coloca ninguém na casa sem o aceite de quem responde por ela", async () => {
  await live("duda", "Apê", "Rua D");
  const souza = await lib.createFamily(db, "duda", "Souza");
  const apt = (await lib.getMyHouse(db, "duda"))!.id;
  // Quem convida é o caio, admin que não mora na casa.
  await setAdmin(db, "ana", silva, "caio", true);
  await lib.inviteToFamily(db, "caio", silva, "duda");
  const inviteId = (await lib.getNotices(db, "duda")).families[0]!.id;
  expect(await compareFamilies(db, "duda", { inviteId })).not.toBeNull();
  await mergeFamilies(db, "duda", { inviteId }, { fromId: souza, name: "Silva", houses: { [apt]: home }, people: {}, me: "", books: [] });
  expect((await lib.getMyHouse(db, "duda"))!.id).toBe(apt);
  expect((await lib.getNotices(db, "ana")).requests).toMatchObject([{ id: "duda", merge: true }]);
  await owners.answerHouseRequest(db, "ana", "duda", true);
  expect((await lib.getMyHouse(db, "duda"))!.id).toBe(home);
  expect((await lib.getFamily(db, "ana"))!.houses.map((h) => h.name)).not.toContain("Apê");
});

test("link da casa: quem acabou de criar a conta entra na casa e na família, sem criar nada", async () => {
  await expect(lib.createInvite(db, "bia", "casa")).rejects.toThrow("Só ana");
  const code = await lib.createInvite(db, "ana", "casa");
  expect(await lib.getInvite(db, code)).toMatchObject({ houseName: "Casa", familyId: null });
  await expect(lib.acceptInvite(db, "duda", code)).rejects.toThrow("venceu");
  await expect(lib.acceptHouseLink(db, "ana", code)).rejects.toThrow("é seu");
  await expect(lib.acceptHouseLink(db, "bia", code)).rejects.toThrow("já mora");

  await lib.addPerson(db, "ana", { name: "Dudinha", inFamily: true, familyId: silva, houseId: home });
  const me = (await savedIn(db, home))[0]!;
  await claimPerson(db, { id: "duda", name: "duda" }, me.id);
  expect(await savedIn(db, home)).toHaveLength(1);

  expect(await lib.acceptHouseLink(db, "duda", code)).toBeNull();
  await claimPerson(db, { id: "duda", name: "duda" }, me.id);
  expect(await savedIn(db, home)).toEqual([]);
  expect((await lib.getMyHouse(db, "duda"))!.id).toBe(home);
  expect((await lib.getFamilies(db, "duda")).map((f) => f.id)).toEqual([silva]);
  expect(await ownerOf(home)).toBe("ana");
  await add("ana", "Duna");
  expect(await titles("duda")).toEqual(["Duna"]);
  await expect(lib.acceptHouseLink(db, "caio", code)).rejects.toThrow("venceu");
});

test("link da casa: quem já tinha casa pode juntar as duas, e o link cai se a casa muda de responsável", async () => {
  const code = await lib.createInvite(db, "ana", "casa");
  await owners.passHouse(db, "ana", "bia");
  expect(await lib.getInvite(db, code)).toBeNull();
  await live("duda", "Apê");
  const old = (await lib.getMyHouse(db, "duda"))!.id;
  const other = await lib.createFamily(db, "duda", "Souza");
  expect(await lib.acceptHouseLink(db, "duda", await lib.createInvite(db, "bia", "casa"), true)).toEqual({ from: other, to: silva });
  expect((await lib.getMyHouse(db, "duda"))!.id).toBe(home);
  expect((await lib.getFamilies(db, "duda")).flatMap((f) => f.houses.map((h) => h.id))).not.toContain(old);
});
