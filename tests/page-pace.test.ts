import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getBookStory } from "@/lib/book-story";
import { getStats } from "@/lib/checkins";
import { clearHistory, getClearable } from "@/lib/clear-history";
import * as lib from "@/lib/library";
import * as c from "@/lib/page-clock";
import { findBookPages, getBookPace, getMyPace, savePace, setBookPages } from "@/lib/page-pace";

const MIN = 60_000;

test("cada toque fecha uma página, e pausa, toque duplo e celular esquecido não entram", () => {
  let k = c.startPages("x", "", 0);
  expect(c.turnPage(k, 500)).toBe(k);
  k = c.turnPage(k, 2 * MIN);
  k = c.holdPage(k, 2.5 * MIN);
  expect(c.onPage(k, 60 * MIN)).toBe(0.5 * MIN);
  expect(c.turnPage(k, 60 * MIN)).toBe(k);
  k = c.turnPage(c.resumePage(k, 60 * MIN), 60.5 * MIN);
  expect(k.laps).toEqual([2 * MIN, MIN]);
  // Desfazer devolve o tempo à página, e nada se perde.
  const back = c.undoPage(k, 61 * MIN);
  expect([back.laps, c.onPage(back, 61 * MIN)]).toEqual([[2 * MIN], 1.5 * MIN]);
  expect(c.forgotten(k, 80 * MIN)).toBe(true);
  expect(c.turnPage(k, 80 * MIN)).toBe(k);
  expect(c.onPage(c.restartPage(k, 80 * MIN), 81 * MIN)).toBe(MIN);
});

test("os textos da conta", () => {
  expect([40, 60, 100, 0.2].map(c.pageTime)).toEqual(["40 s", "1 min", "1 min 40 s", "1 s"]);
  expect([45 * 60, 59.6 * 60, 3600, 500 * 60, 599 * 60, 1130 * 60].map(c.bookTime)).toEqual(["45 min", "1 hora", "1 hora", "8 h 20 min", "10 horas", "19 horas"]);
  const pace = { seconds: 120, pages: 1 };
  expect(c.daysText(pace, 300, null)).toBe("Lendo 30 minutos por dia, 20 dias");
  expect(c.daysText(pace, 301, { unit: "paginas", perDay: 10 })).toBe("Com a sua meta de 10 páginas por dia, 31 dias");
});

let db: Db;
let duna: string;
let emma: string;
const book = async (id: string) => (await lib.getBook(db, "ana", id))!;
const input = (more = {}) => ({ id: crypto.randomUUID(), bookId: duna, seconds: 200, pages: 2, bookPages: 0, checkin: false, ...more });
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  [duna, emma] = (await lib.addBooks(db, "ana", [{ title: "Duna" }, { title: "Emma" }])).map((b) => b.id) as [string, string];
});

test("o ritmo de um livro vale para ele, e a média vale para os outros", async () => {
  expect(await getBookPace(db, "ana", await book(duna))).toEqual({ here: null, all: null, pages: undefined });
  const first = input({ bookPages: 680 });
  await savePace(db, "ana", first);
  await savePace(db, "ana", first);
  await savePace(db, "ana", input({ bookId: "", seconds: 100, pages: 1 }));
  expect(await getBookPace(db, "ana", await book(duna))).toEqual({ here: { seconds: 200, pages: 2 }, all: { seconds: 300, pages: 3 }, pages: { count: 680, exact: true } });
  expect(await getBookPace(db, "ana", await book(emma))).toEqual({ here: null, all: { seconds: 300, pages: 3 }, pages: undefined });
  expect(await getMyPace(db, "bia")).toBeNull();
  // Sem pedir, não vira check-in.
  expect((await getStats(db, "ana")).days).toBe(0);
  await setBookPages(db, "ana", duna, 700);
  expect(await findBookPages(db, "ana", duna, async () => { throw new Error("não precisa perguntar"); })).toEqual({ count: 700, exact: true });
  await expect(setBookPages(db, "ana", emma, 10)).rejects.toThrow(lib.UserError);
});

test("pode contar como leitura de hoje, aparece na história e dá para apagar", async () => {
  const saved = await savePace(db, "ana", input({ checkin: true }));
  expect(saved.checkin!.streak).toBe(1);
  expect(await getStats(db, "ana")).toMatchObject({ days: 1, minutes: 3, pages: 2 });
  expect((await getBookStory(db, "ana", await book(duna))).items).toContainEqual(expect.objectContaining({ title: "Você cronometrou o seu ritmo", detail: "1 min 40 s por página, em 2 páginas" }));
  const items = (await getClearable(db, "ana", { bookId: duna })).filter((i) => i.id.startsWith("ritmo "));
  expect(items).toHaveLength(1);
  await clearHistory(db, "ana", { ids: items.map((i) => i.id), onlyToday: false });
  expect(await getMyPace(db, "ana")).toBeNull();
  expect((await getStats(db, "ana")).days).toBe(1);
});

test("tempo impossível, livro de outra pessoa e páginas demais são recusados", async () => {
  for (const bad of [{ seconds: 0 }, { pages: 0 }, { pages: 1, seconds: 901 }, { bookPages: 10_000 }, { id: "x" }]) await expect(savePace(db, "ana", input(bad))).rejects.toThrow(lib.UserError);
  await expect(savePace(db, "bia", input())).rejects.toThrow("Livro não encontrado.");
  expect(await db.$count(schema.pageTiming)).toBe(0);
});
