import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { answerChange, getBookChanges, keepAllChanges } from "@/lib/house-edits";
import { setCopies } from "@/lib/copies";
import { setJointBooks } from "@/lib/house-owner";
import * as lib from "@/lib/library";

let db: Db;
let duna = "";
const jpeg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, n]);
const edit = { title: "Duna", author: "", notes: "", genre: "", themes: [] as string[] };
const changes = () => getBookChanges(db, "bia");
const row = async () => (await db.select().from(schema.book).where(eq(schema.book.id, duna)))[0];
const titles = async (who: string) => (await lib.getShelf(db, who)).map((b) => b.title);

/** Ana e bia moram juntas. O caio é da família, em outra casa. O livro é da bia. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  await lib.setMyHouse(db, "ana", "", { name: "Casa", address: "" });
  await lib.setMyHouse(db, "caio", "", { name: "Do Caio", address: "" });
  const family = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptHouseLink(db, "bia", await lib.createInvite(db, "ana", "casa"));
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "familia", family));
  duna = (await lib.addBooks(db, "bia", [{ title: "Duna" }]))[0]!.id;
});

test("quem mora junto edita e o dono é avisado; a família de outra casa não edita", async () => {
  expect(await titles("caio")).toEqual(["Duna"]);
  expect((await lib.getBook(db, "caio", duna))!.canEdit).toBe(false);
  expect((await lib.getBook(db, "ana", duna))!.canEdit).toBe(true);
  await expect(lib.updateBook(db, "caio", duna, edit)).rejects.toThrow("Só o dono");
  await expect(lib.deleteBook(db, "caio", duna)).rejects.toThrow("Só o dono");
  await expect(lib.setPrivacy(db, "ana", duna, "escondido")).rejects.toThrow("Só o dono");

  await lib.updateBook(db, "ana", duna, { ...edit, title: "Duna 1", genre: "Ficção científica" });
  await lib.updateBook(db, "ana", duna, { ...edit, title: "Duna 2", genre: "Ficção científica" });
  // Um aviso só, contando desde o começo.
  expect(await changes()).toMatchObject([
    { by: "ana", removed: false, lines: [{ label: "Título", from: "Duna", to: "Duna 2" }, { label: "Gênero", from: "", to: "Ficção científica" }] },
  ]);
  expect(await getBookChanges(db, "ana")).toEqual([]);
  await expect(answerChange(db, "ana", duna, true)).rejects.toThrow("já foi respondido");
  await answerChange(db, "bia", duna, true);
  expect(await row()).toMatchObject({ title: "Duna", genre: "" });
  expect(await changes()).toEqual([]);
});

test("a mudança do dono não avisa, e desfazer respeita o que ele mudou depois", async () => {
  await lib.updateBook(db, "bia", duna, { ...edit, author: "Herbert" });
  expect(await changes()).toEqual([]);
  await lib.updateBook(db, "ana", duna, { ...edit, title: "Errado", author: "Errado" });
  await lib.updateBook(db, "bia", duna, { ...edit, title: "Errado", author: "Frank Herbert" });
  await answerChange(db, "bia", duna, true);
  expect(await row()).toMatchObject({ title: "Duna", author: "Frank Herbert" });
  // Voltar para como era tira o aviso, e manter deixa como está.
  await lib.updateBook(db, "ana", duna, { ...edit, title: "X", author: "Frank Herbert" });
  await lib.updateBook(db, "ana", duna, { ...edit, author: "Frank Herbert" });
  expect(await changes()).toEqual([]);
  await lib.updateBook(db, "ana", duna, { ...edit, title: "Y" });
  await keepAllChanges(db, "bia");
  expect(await changes()).toEqual([]);
  expect((await row())!.title).toBe("Y");
});

test("a foto da capa volta ao desfazer", async () => {
  await lib.setCoverPhoto(db, "bia", duna, jpeg(1));
  const before = (await row())!.coverUrl!;
  const id = before.split("/").pop()!;
  await lib.setCoverPhoto(db, "ana", duna, jpeg(2));
  await lib.setCover(db, "ana", duna, "https://covers.openlibrary.org/b/id/5-L.jpg");
  expect((await changes())[0]).toMatchObject({ oldCover: before, lines: [] });
  expect([...(await lib.getCoverPhoto(db, id))!]).toEqual([...jpeg(1)]);
  await answerChange(db, "bia", duna, true);
  expect((await row())!.coverUrl).toBe(before);
  expect(await db.select().from(schema.coverPhoto)).toHaveLength(1);
  expect([...(await lib.getCoverPhoto(db, id))!]).toEqual([...jpeg(1)]);
});

test("livro tirado some, volta com o histórico, ou é apagado pelo dono", async () => {
  await lib.lendBook(db, "bia", duna, { borrower: "user:caio" });
  await expect(lib.deleteBook(db, "ana", duna)).rejects.toThrow("emprestado");
  await lib.returnBook(db, "bia", duna);
  await lib.deleteBook(db, "ana", duna);
  for (const who of ["ana", "bia", "caio"]) expect(await titles(who)).toEqual([]);
  expect(await lib.getBook(db, "bia", duna)).toBeNull();
  await keepAllChanges(db, "bia");
  expect(await changes()).toMatchObject([{ removed: true, title: "Duna" }]);
  await answerChange(db, "bia", duna, true);
  expect((await lib.getBook(db, "bia", duna))!.history).toHaveLength(1);

  await lib.deleteBook(db, "ana", duna);
  await answerChange(db, "bia", duna, false);
  expect(await row()).toBeUndefined();
});

test("livro escondido continua só do dono", async () => {
  await lib.setPrivacy(db, "bia", duna, "escondido");
  await expect(lib.updateBook(db, "ana", duna, edit)).rejects.toThrow("Só o dono");
});

test("casa com livros de todos: qualquer morador é dono, sem avisos", async () => {
  await expect(setJointBooks(db, "bia", true)).rejects.toThrow("Só ana");
  await setJointBooks(db, "ana", true);
  const seen = (await lib.getBook(db, "ana", duna))!;
  expect(seen).toMatchObject({ isMine: true, joint: true, ownerName: "Casa", addedBy: "bia" });
  expect(seen.owners.sort()).toEqual(["ana", "bia"]);
  expect(await lib.getBook(db, "caio", duna)).toMatchObject({ isMine: false, canEdit: false, ownerName: "Casa" });
  expect(await lib.getShelf(db, "ana")).toMatchObject([{ isMine: true, ownerName: "Casa" }]);
  expect(await lib.getShelf(db, "caio")).toMatchObject([{ isMine: false }]);

  await lib.updateBook(db, "ana", duna, { ...edit, title: "Duna 2" });
  await lib.setPrivacy(db, "ana", duna, "bloqueado");
  await setCopies(db, "ana", duna, 2);
  expect(await titles("bia")).toEqual(["Duna 2", "Duna 2"]);
  expect(await changes()).toEqual([]);
  await setCopies(db, "ana", duna, 1);
  await expect(lib.lendBook(db, "caio", duna, { borrower: "user:caio" })).rejects.toThrow("bloqueou");
  await expect(lib.lendBook(db, "ana", duna, { borrower: "user:bia" })).rejects.toThrow("já é dessa pessoa");
  await lib.lendBook(db, "ana", duna, { borrower: "user:caio" });
  await lib.returnBook(db, "ana", duna);

  // Tirar da estante ainda espera quem adicionou.
  await lib.deleteBook(db, "ana", duna);
  expect(await changes()).toMatchObject([{ removed: true, by: "ana" }]);
  await answerChange(db, "bia", duna, true);

  // Esconder é só de quem adicionou, e o escondido sai do que é da casa.
  await expect(lib.setPrivacy(db, "ana", duna, "escondido")).rejects.toThrow("Só o dono");
  await lib.setPrivacy(db, "bia", duna, "escondido");
  expect(await lib.getBook(db, "ana", duna)).toBeNull();
  await expect(lib.updateBook(db, "ana", duna, edit)).rejects.toThrow("Só o dono");
  await lib.setPrivacy(db, "bia", duna, "aberto");

  await setJointBooks(db, "ana", false);
  expect(await lib.getBook(db, "ana", duna)).toMatchObject({ isMine: false, canEdit: true, ownerName: "bia" });
});
