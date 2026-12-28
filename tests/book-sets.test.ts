import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getBookSet, removeBookSet, saveBookSet } from "@/lib/book-sets";
import { importBooks, setCopies } from "@/lib/copies";
import * as lib from "@/lib/library";

let db: Db;
let ids: string[] = [];
const book = (id: string, title: string) => ({ id, title, author: "" });
const titles = async (who: string, id: string, title: string) => (await getBookSet(db, who, book(id, title)))?.books.map((b) => b.title);

/** Ana e bia moram juntas. O caio é da família, em outra casa. O volume 2 é da bia. */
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
  const [a, c] = await importBooks(db, "ana", [{ title: "Vol 1" }, { title: "Vol 3" }]);
  const [b] = await importBooks(db, "bia", [{ title: "Vol 2" }]);
  ids = [a!.id, b!.id, c!.id];
});

test("junta na ordem, muda, e só quem é da casa mexe", async () => {
  const input = { name: " Trilogia ", kind: "serie", bookIds: ids };
  await expect(saveBookSet(db, "caio", ids[0]!, input)).rejects.toThrow("da sua casa");
  await expect(saveBookSet(db, "ana", ids[0]!, { ...input, bookIds: [ids[0]!] })).rejects.toThrow("dois");
  await expect(saveBookSet(db, "ana", ids[0]!, { ...input, kind: "x" })).rejects.toThrow("box");
  await expect(saveBookSet(db, "ana", ids[0]!, { ...input, name: " " })).rejects.toThrow("nome");
  await saveBookSet(db, "ana", ids[0]!, input);
  expect(await getBookSet(db, "caio", book(ids[1]!, "Vol 2"))).toMatchObject({
    name: "Trilogia",
    kind: "serie",
    books: [{ title: "Vol 1", current: false }, { title: "Vol 2", current: true }, { title: "Vol 3", current: false }],
  });
  await saveBookSet(db, "bia", ids[1]!, { name: "Box", kind: "box", bookIds: [ids[2]!, ids[1]!] });
  expect(await titles("ana", ids[2]!, "Vol 3")).toEqual(["Vol 3", "Vol 2"]);
  expect(await titles("ana", ids[0]!, "Vol 1")).toBeUndefined();
  await expect(removeBookSet(db, "caio", ids[1]!)).rejects.toThrow("da casa");
  await removeBookSet(db, "ana", ids[1]!);
  expect(await titles("ana", ids[2]!, "Vol 3")).toBeUndefined();
  expect(await lib.getShelf(db, "ana")).toHaveLength(3);
});

test("livro escondido não aparece e continua no conjunto; conjunto vazio some", async () => {
  await saveBookSet(db, "ana", ids[0]!, { name: "Trilogia", kind: "serie", bookIds: ids });
  await lib.setPrivacy(db, "bia", ids[1]!, "escondido");
  expect(await titles("ana", ids[0]!, "Vol 1")).toEqual(["Vol 1", "Vol 3"]);
  await saveBookSet(db, "ana", ids[0]!, { name: "Trilogia", kind: "serie", bookIds: [ids[2]!, ids[0]!] });
  expect(await titles("bia", ids[1]!, "Vol 2")).toEqual(["Vol 3", "Vol 1", "Vol 2"]);

  const [x, y] = await importBooks(db, "ana", [{ title: "X" }, { title: "Y" }]);
  await saveBookSet(db, "ana", x!.id, { name: "Outro", kind: "box", bookIds: [x!.id, y!.id] });
  await saveBookSet(db, "ana", ids[0]!, { name: "Tudo", kind: "colecao", bookIds: [ids[0]!, x!.id, y!.id] });
  expect((await db.select().from(schema.bookSet)).map((s) => [s.name, s.kind])).toEqual([["Tudo", "colecao"]]);
});

test("outro exemplar mostra o mesmo conjunto, e o lugar passa quando uma cópia sai", async () => {
  await setCopies(db, "ana", ids[0]!, 2);
  const other = (await lib.getShelf(db, "ana")).find((b) => b.title === "Vol 1" && b.id !== ids[0])!;
  await saveBookSet(db, "ana", other.id, { name: "Dupla", kind: "serie", bookIds: [other.id, ids[2]!] });
  expect(await titles("ana", ids[0]!, "Vol 1")).toEqual(["Vol 1", "Vol 3"]);
  await setCopies(db, "ana", ids[0]!, 1);
  expect(await getBookSet(db, "ana", book(ids[0]!, "Vol 1"))).toMatchObject({ books: [{ id: ids[0], current: true }, { title: "Vol 3" }] });
});
