import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { titleKey } from "@/lib/title";

let db: Db;

beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(
    ["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })),
  );
});

const addOne = async (owner: string, title = "Dom Casmurro") =>
  (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const befriend = async (a: string, b: string) =>
  lib.acceptInvite(db, b, await lib.createInvite(db, a, "amigo"));
const makeFamily = async (a: string, b: string) => {
  await lib.createFamily(db, a, "Silva");
  await lib.acceptInvite(db, b, await lib.createInvite(db, a, "familia"));
};

test("empresta, mostra com quem está e volta para a estante", async () => {
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, { borrowerName: "Tio Zé", address: "Rua A, 10", dueOn: "2027-01-10" });
  expect((await lib.getShelf(db, "ana"))[0]!.loan).toMatchObject({ borrowerName: "Tio Zé", address: "Rua A, 10" });
  await expect(lib.lendBook(db, "ana", id, { borrowerName: "Outro" })).rejects.toThrow("já está com Tio Zé");
  await lib.returnBook(db, "ana", id);
  const after = (await lib.getBook(db, "ana", id))!;
  expect(after.loan).toBeNull();
  expect(after.history).toHaveLength(1);
});

test("dois empréstimos simultâneos: só um vale", async () => {
  const id = await addOne("ana");
  const results = await Promise.allSettled(
    ["X", "Y"].map((borrowerName) => lib.lendBook(db, "ana", id, { borrowerName })),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
});

test("estranho não vê, não empresta, não dá baixa, não edita nem apaga", async () => {
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, { borrowerName: "Zé" });
  expect(await lib.getBook(db, "duda", id)).toBeNull();
  expect(await lib.getBook(db, "duda", "nao-e-id")).toBeNull();
  expect(await lib.getFriendShelf(db, "duda", "ana")).toBeNull();
  await expect(lib.returnBook(db, "duda", id)).rejects.toThrow(lib.UserError);
  await expect(lib.lendBook(db, "duda", id, { borrowerName: "D" })).rejects.toThrow(lib.UserError);
  await expect(lib.updateBook(db, "duda", id, { title: "x", author: "", notes: "" })).rejects.toThrow(lib.UserError);
  await expect(lib.deleteBook(db, "duda", id)).rejects.toThrow(lib.UserError);
});

test("família compartilha a estante e dá baixa, mas só o dono apaga", async () => {
  await makeFamily("ana", "bia");
  const id = await addOne("ana");
  expect((await lib.getShelf(db, "bia")).map((b) => b.id)).toEqual([id]);
  await lib.lendBook(db, "bia", id, { borrowerName: "Zé" });
  await lib.returnBook(db, "bia", id);
  await expect(lib.deleteBook(db, "bia", id)).rejects.toThrow("Só o dono");
  await lib.leaveFamily(db, "bia");
  expect(await lib.getShelf(db, "bia")).toEqual([]);
});

test("amigo vê a estante sem saber com quem está o livro", async () => {
  await befriend("ana", "caio");
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, { borrowerName: "Zé", address: "Rua Secreta" });
  const shelf = (await lib.getFriendShelf(db, "caio", "ana"))!;
  expect(shelf.books[0]!.lent).toBe(true);
  expect(JSON.stringify(shelf)).not.toMatch(/Zé|Secreta/);
  expect(await lib.getBook(db, "caio", id)).toBeNull();
});

test("empréstimo pela conta aparece para quem pegou, e só vale para contatos", async () => {
  await befriend("ana", "caio");
  const id = await addOne("ana");
  await expect(lib.lendBook(db, "ana", id, { borrowerId: "duda" })).rejects.toThrow("não está nos seus amigos");
  await lib.lendBook(db, "ana", id, { borrowerId: "caio" });
  expect((await lib.getBorrowed(db, "caio"))[0]).toMatchObject({ title: "Dom Casmurro", ownerName: "ana" });
});

test("convite vale uma vez, não serve para quem criou e vence", async () => {
  const code = await lib.createInvite(db, "ana", "amigo");
  await expect(lib.acceptInvite(db, "ana", code)).rejects.toThrow("é seu");
  await lib.acceptInvite(db, "bia", code);
  await expect(lib.acceptInvite(db, "caio", code)).rejects.toThrow("já foi usado");
  expect((await lib.getFriends(db, "ana")).map((f) => f.id)).toEqual(["bia"]);
  const old = await lib.createInvite(db, "ana", "amigo");
  await db.update(schema.invite).set({ expiresAt: new Date(0) });
  await expect(lib.acceptInvite(db, "caio", old)).rejects.toThrow("venceu");
});

test("quem já tem família não entra em outra, e o convite continua valendo", async () => {
  await makeFamily("ana", "bia");
  await lib.createFamily(db, "caio", "Souza");
  const code = await lib.createInvite(db, "caio", "familia");
  await expect(lib.acceptInvite(db, "bia", code)).rejects.toThrow("já está em uma família");
  await lib.acceptInvite(db, "duda", code);
  expect((await lib.getFamily(db, "caio"))!.members).toHaveLength(2);
});

test("limite diário de fotos", async () => {
  for (let i = 0; i < lib.SCANS_PER_DAY; i++) await lib.reserveScan(db, "ana", "2027-01-01");
  await expect(lib.reserveScan(db, "ana", "2027-01-01")).rejects.toThrow("Tente de novo amanhã");
  await lib.reserveScan(db, "ana", "2027-01-02");
});

test("título é obrigatório, capa só por https e chave ignora acento", async () => {
  await expect(lib.addBooks(db, "ana", [{ title: "  " }])).rejects.toThrow("título");
  await lib.addBooks(db, "ana", [{ title: "A", coverUrl: "javascript:alert(1)" }]);
  expect((await lib.getShelf(db, "ana"))[0]!.coverUrl).toBeNull();
  expect(titleKey("Memórias Póstumas!")).toBe(titleKey("MEMORIAS POSTUMAS"));
});
