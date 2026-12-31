import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { placeOf, uniqueWorks } from "@/lib/discover";
import { getWishList, setWish } from "@/lib/wishes";

const book = (title: string, author = "", coverUrl: string | null = null) => ({ title, author, coverUrl });

test("diz se o livro achado já está na estante, igual ou só parecido", () => {
  const shelf = [
    { id: "1", title: "Sapiens: uma breve história", author: "Yuval Noah Harari", read: false },
    { id: "2", title: "Dom Casmurro", author: "Machado de Assis", read: true },
  ];
  expect(placeOf(book("DOM CASMURRO", "Machado de Assis"), shelf)).toMatchObject({ id: "2", exact: true, read: true });
  expect(placeOf(book("Sapiens", "Yuval Noah Harari"), shelf)).toMatchObject({ id: "1", exact: false });
  expect(placeOf(book("Sapiens", "Outra Pessoa"), shelf)).toBeNull();
  expect(placeOf(book("Quincas Borba", "Machado de Assis"), shelf)).toBeNull();
});

test("edições repetidas viram uma, a que tem capa", () => {
  const found = [book("Duna", "Frank Herbert"), book("Duna", "Frank Herbert", "capa"), book("Poemas", "A. Silva"), book("Poemas", "B. Souza")];
  expect(uniqueWorks(found)).toEqual([found[1], found[2], found[3]]);
});

test("guarda um livro que ninguém tem, e avisa quando o título já é de outro autor", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "ana", email: "ana@example.com" });
  expect(await setWish(db, "ana", book("Poemas", "Ana Silva"), true)).toBe(true);
  expect(await setWish(db, "ana", book("Poemas", "Ana Silva"), true)).toBe(true);
  expect(await setWish(db, "ana", book("Poemas", "Bento Souza"), true)).toBe(false);
  expect((await getWishList(db, "ana")).map((b) => [b.title, b.author, b.href])).toEqual([["Poemas", "Ana Silva", undefined]]);
});

test("quero ler diz se o livro está em casa, com a família ou em lugar nenhum", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  await lib.addBooks(db, "ana", [{ title: "Duna" }]);
  await lib.addBooks(db, "bia", [{ title: "Duna" }, { title: "Iracema" }]);
  for (const title of ["Duna", "Iracema", "Confissões"]) await setWish(db, "ana", book(title), true);
  const places = Object.fromEntries((await getWishList(db, "ana")).map((b) => [b.title, b.place]));
  expect(places).toEqual({ Duna: "casa", Iracema: "familia", Confissões: "fora" });
});
