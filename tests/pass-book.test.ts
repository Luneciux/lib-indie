import { PGlite } from "@electric-sql/pglite";
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { saveBookSet } from "@/lib/book-sets";
import { answerChange, getBookChanges, keepAllChanges } from "@/lib/house-edits";
import { setHouseOnly, setJointBooks } from "@/lib/house-owner";
import { joinQueue } from "@/lib/lending";
import * as lib from "@/lib/library";
import { getNewOwners, passBook } from "@/lib/pass-book";

let db: Db;
let duna = "";
const edit = { title: "Duna", author: "", notes: "", genre: "", themes: [] as string[] };
const row = async () => (await db.select().from(schema.book).where(eq(schema.book.id, duna)))[0]!;
const open = async () => (await db.select().from(schema.loan).where(and(eq(schema.loan.bookId, duna), isNull(schema.loan.returnedAt))))[0];

/** Ana e bia moram juntas. O caio é da família, em outra casa. O davi é amigo da ana, a eva não. O livro está com a ana. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "davi", "eva"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  await lib.setMyHouse(db, "ana", "", { name: "Casa", address: "" });
  await lib.setMyHouse(db, "caio", "", { name: "Do Caio", address: "" });
  const family = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptHouseLink(db, "bia", await lib.createInvite(db, "ana", "casa"));
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "familia", family));
  await db.insert(schema.friendship).values({ userA: "ana", userB: "davi" });
  duna = (await lib.addBooks(db, "ana", [{ title: "Duna" }]))[0]!.id;
});

test("o livro vai para o dono e fica como emprestado para quem passou", async () => {
  expect((await getNewOwners(db, "ana")).map((p) => [p.id, p.housemate, p.sees])).toEqual([["bia", true, true], ["caio", false, true], ["davi", false, false]]);
  await joinQueue(db, "caio", duna);
  expect(await passBook(db, "ana", duna, "caio", true)).toEqual({ sees: true });
  expect(await row()).toMatchObject({ ownerId: "caio" });
  expect(await open()).toMatchObject({ borrowerId: "ana", borrowerName: "ana" });
  expect(await db.select().from(schema.bookQueue)).toEqual([]);
  expect((await lib.getBorrowed(db, "ana")).map((b) => [b.title, b.ownerName])).toEqual([["Duna", "caio"]]);
  expect(await getBookChanges(db, "caio")).toMatchObject([{ title: "Duna", by: "ana", passed: "recebido", removed: false }]);
  // Manter tudo não responde por este aviso. Dizer que é meu, sim.
  await keepAllChanges(db, "caio");
  expect(await getBookChanges(db, "caio")).toHaveLength(1);
  await answerChange(db, "caio", duna, false);
  expect(await getBookChanges(db, "caio")).toEqual([]);
  expect(await row()).toMatchObject({ ownerId: "caio" });
});

test("quem recebeu diz que não é dele, e o livro volta como era", async () => {
  await setHouseOnly(db, "ana", duna, true);
  await passBook(db, "ana", duna, "davi", true);
  expect(await row()).toMatchObject({ ownerId: "davi", houseOnly: false });
  expect(await lib.getBook(db, "ana", duna)).toBeNull();
  await answerChange(db, "davi", duna, true);
  expect(await row()).toMatchObject({ ownerId: "ana", houseOnly: true });
  expect(await open()).toBeUndefined();
  expect(await getBookChanges(db, "davi")).toEqual([]);
  expect(await getBookChanges(db, "ana")).toMatchObject([{ by: "davi", passed: "devolvido" }]);
  await answerChange(db, "ana", duna, false);
  expect(await getBookChanges(db, "ana")).toEqual([]);
});

test("o empréstimo aberto: termina se é com o dono, continua se é com outra pessoa", async () => {
  await lib.lendBook(db, "ana", duna, { borrower: "user:caio" });
  await passBook(db, "ana", duna, "caio", true);
  expect(await open()).toBeUndefined();
  await answerChange(db, "caio", duna, true);
  await lib.lendBook(db, "ana", duna, { borrower: "user:davi" });
  await passBook(db, "ana", duna, "caio", true);
  expect(await open()).toMatchObject({ borrowerId: "davi" });
});

test("a edição de quem mora junto não apaga o aviso de quem passou", async () => {
  await passBook(db, "ana", duna, "bia", true);
  expect(await open()).toBeUndefined();
  await lib.updateBook(db, "ana", duna, { ...edit, title: "Duna 2" });
  expect(await getBookChanges(db, "bia")).toMatchObject([{ passed: "recebido", lines: [{ from: "Duna", to: "Duna 2" }] }]);
  await lib.updateBook(db, "ana", duna, edit);
  expect(await getBookChanges(db, "bia")).toMatchObject([{ passed: "recebido", lines: [] }]);
  await lib.updateBook(db, "ana", duna, { ...edit, title: "Duna 2" });
  await answerChange(db, "bia", duna, true);
  expect(await row()).toMatchObject({ ownerId: "ana", title: "Duna" });
});

test("tirado da estante antes da resposta: desfazer traz de volta sem devolver a quem passou", async () => {
  await passBook(db, "ana", duna, "bia", false);
  await lib.deleteBook(db, "ana", duna);
  await answerChange(db, "bia", duna, true);
  expect(await row()).toMatchObject({ ownerId: "bia", removedAt: null });
  expect(await getBookChanges(db, "bia")).toMatchObject([{ passed: "recebido", removed: false }]);
});

test("sai do conjunto da casa antiga", async () => {
  const other = (await lib.addBooks(db, "ana", [{ title: "Messias de Duna" }]))[0]!.id;
  await saveBookSet(db, "ana", duna, { name: "Duna", kind: "serie", bookIds: [duna, other] });
  await passBook(db, "ana", duna, "caio", false);
  expect(await open()).toBeUndefined();
  expect((await db.select().from(schema.bookSetItem)).map((i) => i.bookId)).toEqual([other]);
});

test("quem não pode", async () => {
  await expect(passBook(db, "bia", duna, "caio", false)).rejects.toThrow("Só quem adicionou");
  await expect(passBook(db, "ana", duna, "ana", false)).rejects.toThrow("já é dessa pessoa");
  await expect(passBook(db, "ana", duna, "eva", false)).rejects.toThrow("família ou um amigo");
  await setJointBooks(db, "ana", true);
  await expect(passBook(db, "ana", duna, "bia", false)).rejects.toThrow("já é dessa pessoa");
  await expect(passBook(db, "bia", duna, "caio", false)).rejects.toThrow("Só quem adicionou");
  await lib.setPrivacy(db, "ana", duna, "escondido");
  await expect(passBook(db, "ana", duna, "caio", false)).rejects.toThrow("escondido");
});
