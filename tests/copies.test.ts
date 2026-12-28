import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getHomeBooks, importBooks, setCopies } from "@/lib/copies";
import { nearOf, resolveNear, type Choice } from "@/lib/near";
import { getBookChanges } from "@/lib/house-edits";
import * as lib from "@/lib/library";
import { findNear, findSame, type OwnedBook } from "@/lib/owned";
import { saveReview } from "@/lib/reading";
import { parseTitles } from "@/lib/shelf-import";

let db: Db;
const titles = async (who: string) => (await lib.getShelf(db, who)).map((b) => b.title);

/** Ana e bia moram juntas. O caio é da família, em outra casa. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  await lib.setMyHouse(db, "ana", "", { name: "Casa", address: "" });
  await lib.setMyHouse(db, "caio", "", { name: "Do Caio", address: "" });
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptHouseLink(db, "bia", await lib.createInvite(db, "ana", "casa"));
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "familia", silva));
});

test("o que já está em casa ou se repete na lista não entra de novo", async () => {
  await importBooks(db, "ana", [{ title: "Dom Casmurro", author: "Machado de Assis" }]);
  await importBooks(db, "bia", [{ title: "Duna" }]);
  // Acento, maiúscula e pontuação não contam, e o livro de quem mora comigo também não entra.
  await importBooks(db, "ana", [{ title: "DOM CASMURRO!" }, { title: "Duna" }, { title: "Iracema" }, { title: "iracema" }]);
  expect(await titles("ana")).toEqual(["Dom Casmurro", "Duna", "Iracema"]);
  await expect(importBooks(db, "ana", [{ title: "Duna" }])).rejects.toThrow("já está na sua casa");
  // Em outra casa é outra cópia.
  await importBooks(db, "caio", [{ title: "Duna" }]);
  expect(await titles("ana")).toEqual(["Dom Casmurro", "Duna", "Duna", "Iracema"]);
  expect((await getHomeBooks(db, "ana")).map((b) => [b.title, b.isMine])).toEqual([["Dom Casmurro", true], ["Duna", false], ["Iracema", true]]);
});

test("outra cópia entra quando a pessoa diz, na quantidade que ela diz", async () => {
  await importBooks(db, "ana", [{ title: "Duna", copies: 2 }]);
  await importBooks(db, "ana", [{ title: "Duna", again: true }]);
  expect(await titles("ana")).toEqual(["Duna", "Duna", "Duna"]);
});

test("mudar o número de cópias põe e tira, sem perder avaliação nem a emprestada", async () => {
  const [duna] = await importBooks(db, "ana", [{ title: "Duna", author: "Frank Herbert" }]);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 1]);
  await lib.setCoverPhoto(db, "ana", duna!.id, jpeg);
  await setCopies(db, "ana", duna!.id, 3);
  const all = await lib.getShelf(db, "ana");
  expect(all).toHaveLength(3);
  expect(new Set(all.map((b) => b.coverUrl)).size).toBe(3);

  const [a, b] = all.filter((x) => x.id !== duna!.id);
  await saveReview(db, "bia", a!.id, { answers: { geral: 5 }, comment: "Bom" });
  await lib.lendBook(db, "ana", b!.id, { borrower: "user:caio" });
  await expect(setCopies(db, "ana", duna!.id, 1)).rejects.toThrow("emprestada");
  await setCopies(db, "ana", duna!.id, 2);
  expect((await lib.getShelf(db, "ana")).map((x) => x.id).sort()).toEqual([duna!.id, b!.id].sort());
  expect((await db.select().from(schema.review)).map((r) => r.bookId)).toEqual([duna!.id]);

  await expect(setCopies(db, "bia", duna!.id, 2)).rejects.toThrow("Só o dono");
  await expect(setCopies(db, "ana", duna!.id, 0)).rejects.toThrow("Escolha de 1");
});

test("livro parecido é avisado, e volumes de uma série não se confundem", () => {
  const book = (title: string, author = ""): OwnedBook => ({ id: title, title, author, owner: "ana", isMine: true });
  const owned = [book("O Hobbit", "J. R. R. Tolkien"), book("Duna"), book("Harry Potter: A Pedra Filosofal"), book("Poesias", "Ana Lima")];
  const near = (title: string, author = "") => findNear({ title, author }, owned)?.title;
  expect(findSame({ title: "o hobbit", author: "Tolkien" }, owned)?.title).toBe("O Hobbit");
  expect(findSame({ title: "Hobbit", author: "" }, owned)).toBeUndefined();
  expect(near("Hobbit")).toBe("O Hobbit");
  expect(near("Duna: edição especial")).toBe("Duna");
  expect(near("Poesias", "Rui Melo")).toBe("Poesias");
  expect(near("Harry Potter: A Câmara Secreta")).toBeUndefined();
  expect(near("Duna 2")).toBeUndefined();
});

test("lista colada: marcadores saem, e o autor vem depois do traço", () => {
  const read = (text: string) => parseTitles(text).map((b) => [b.title, b.author]);
  expect(read("1. Dom Casmurro\n- Vidas Secas - Graciliano Ramos\n\n• “O Conto da Aia”,\n[x] Duna — Frank Herbert\n")).toEqual([
    ["Dom Casmurro", ""],
    ["Vidas Secas", "Graciliano Ramos"],
    ["O Conto da Aia", ""],
    ["Duna", "Frank Herbert"],
  ]);
  expect(read("Harry Potter - A Pedra Filosofal\n1984\n1984 - George Orwell\n2001: Uma odisseia no espaço\nIracema; José de Alencar\nIt\tStephen King")).toEqual([
    ["Harry Potter - A Pedra Filosofal", ""],
    ["1984", ""],
    ["1984", "George Orwell"],
    ["2001: Uma odisseia no espaço", ""],
    ["Iracema", "José de Alencar"],
    ["It", "Stephen King"],
  ]);
  expect(() => read(" \n--\n")).toThrow("um título por linha");
});

test("parecidos: cada escolha decide o que entra e o que muda na estante", () => {
  const owned: OwnedBook[] = [
    { id: "a", title: "O Hobbit", author: "Tolkien", owner: "ana", isMine: true },
    { id: "b", title: "Duna", author: "", owner: "bia", isMine: false },
  ];
  const item = (title: string, choice?: Choice, near = nearOf({ title, author: "" }, owned, [])) => ({ title, author: "", keep: true, near, choice });
  expect(resolveNear([item("Hobbit")])).toEqual({ enters: [false], fixes: [], open: 1 });
  expect(resolveNear([item("Hobbit", "fica")])).toEqual({ enters: [false], fixes: [], open: 0 });
  expect(resolveNear([{ ...item("Hobbit", "fica"), fix: { title: "O Hobbit", author: "J. R. R. Tolkien" } }]).fixes).toEqual([
    { bookId: "a", title: "O Hobbit", author: "J. R. R. Tolkien" },
  ]);
  expect(resolveNear([item("Hobbit", "troca")])).toMatchObject({ enters: [false], fixes: [{ bookId: "a", title: "Hobbit" }] });
  expect(resolveNear([item("Hobbit", "ambos")])).toMatchObject({ enters: [true], fixes: [] });
  // O livro de quem mora comigo também muda, e ela recebe o aviso.
  expect(resolveNear([item("Duna: edição especial", "troca")]).fixes).toEqual([{ bookId: "b", title: "Duna: edição especial", author: "" }]);

  // Dois parecidos dentro da mesma lista.
  const first = { title: "Iracema", author: "" };
  const pair = (choice: Choice) => resolveNear([item("Iracema"), item("Iracema: lenda do Ceará", choice, nearOf({ title: "Iracema: lenda do Ceará", author: "" }, owned, [first]))]).enters;
  expect([pair("fica"), pair("troca"), pair("ambos")]).toEqual([[true, false], [false, true], [true, true]]);
});

test("a importação corrige o meu livro sem perder o resto, e o da casa com aviso, mas não o da família", async () => {
  const [hobbit] = await importBooks(db, "ana", [{ title: "Hobbit", copies: 2 }]);
  const [duna] = await importBooks(db, "bia", [{ title: "Duna" }]);
  await saveReview(db, "ana", hobbit!.id, { answers: { geral: 5 }, comment: "" });
  await importBooks(db, "ana", [{ title: "Iracema" }], [{ bookId: hobbit!.id, title: "O Hobbit", author: "Tolkien" }]);
  expect(await titles("ana")).toEqual(["Duna", "Iracema", "O Hobbit", "O Hobbit"]);
  expect(await db.select().from(schema.review)).toHaveLength(1);
  await importBooks(db, "ana", [], [{ bookId: hobbit!.id, title: "Hobbit", author: "" }]);
  await expect(importBooks(db, "caio", [{ title: "Helena" }], [{ bookId: duna!.id, title: "X", author: "" }])).rejects.toThrow("Só o dono");
  await importBooks(db, "ana", [], [{ bookId: duna!.id, title: "Duna", author: "Frank Herbert" }]);
  expect(await getBookChanges(db, "bia")).toMatchObject([{ by: "ana", lines: [{ label: "Autor", from: "", to: "Frank Herbert" }] }]);
  expect(await titles("ana")).toEqual(["Duna", "Hobbit", "Hobbit", "Iracema"]);
});
