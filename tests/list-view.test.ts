import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { addToList, getListView, removeFromList } from "@/lib/list-view";
import { createList } from "@/lib/lists";
import { setWish } from "@/lib/wishes";

let db: Db;
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
});

test("as listas prontas e as criadas põem e tiram do mesmo jeito", async () => {
  const [a, b] = (await lib.addBooks(db, "ana", [{ title: "Vento Sul" }, { title: "Vento Norte" }])).map((x) => x.id) as [string, string];
  const own = await createList(db, "ana", "Férias");
  for (const id of ["quero-ler", "estou-lendo", own, "ja-li"]) {
    const view = async () => (await getListView(db, "ana", id))!;
    expect([(await view()).books.length, (await view()).others.length]).toEqual([0, 2]);
    await addToList(db, "ana", id, [a, b]);
    const full = await view();
    expect([full.books.length, full.others.length, full.own]).toEqual([2, 0, id === own]);
    expect(full.books.every((x) => x.href)).toBe(true);
    await removeFromList(db, "ana", id, [full.books.find((x) => x.title === "Vento Sul")!.id]);
    expect((await view()).books.map((x) => x.title)).toEqual(["Vento Norte"]);
    await removeFromList(db, "ana", id, (await view()).books.map((x) => x.id));
  }
  expect(await getListView(db, "bia", own)).toBeNull();
  expect(await getListView(db, "ana", "inventada")).toBeNull();
});

test("livro avaliado não sai de Já li, e desejo de fora da estante sai", async () => {
  const [{ id }] = (await lib.addBooks(db, "ana", [{ title: "Vento Sul" }])) as [{ id: string }];
  await addToList(db, "ana", "ja-li", [id]);
  expect((await getListView(db, "ana", "ja-li"))!.books[0]!.state).toBe("avaliar");
  await db.insert(schema.review).values({ userId: "ana", bookId: id, answers: {}, comment: "Bom" });
  await removeFromList(db, "ana", "ja-li", [id]);
  expect((await getListView(db, "ana", "ja-li"))!.books[0]!.state).toBe("avaliado");
  await setWish(db, "ana", { title: "De fora", author: "", coverUrl: null }, true);
  const [wish] = (await getListView(db, "ana", "quero-ler"))!.books;
  expect(wish!.href).toBeNull();
  await removeFromList(db, "ana", "quero-ler", [wish!.id]);
  expect((await getListView(db, "ana", "quero-ler"))!.books).toEqual([]);
});
