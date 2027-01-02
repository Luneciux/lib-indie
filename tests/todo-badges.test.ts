import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { BADGES } from "@/lib/badges";
import { getProgress } from "@/lib/checkins";
import { setChristian } from "@/lib/taste";
import { canMark, feastDay, TODOS } from "@/lib/todo-badges";
import { getTodos, markTodo, saveTodoNote, unmarkTodo } from "@/lib/todo-marks";

let db: Db;
const at = (day: string) => new Date(`${day}T15:00:00Z`);
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  vi.useFakeTimers({ toFake: ["Date"], now: at("2027-02-10") });
});
afterEach(() => void vi.useRealTimers());

const done = async (who: string) => (await getTodos(db, who)).filter((b) => b.level).map((b) => b.id);

test("nenhuma badge repete nome, id ou desenho", () => {
  for (const key of ["id", "name", "icon"] as const) expect(new Set(TODOS.map((t) => t[key])).size).toBe(TODOS.length);
  // O check-in guarda só o id, e a tela de compartilhar também acha por ele.
  expect(new Set([...TODOS, ...BADGES].map((b) => b.id)).size).toBe(TODOS.length + BADGES.length);
  expect(TODOS.length + BADGES.length).toBe(270);
});

test("a pessoa marca cada vez que faz, o nível sobe, e ela muda ou desfaz uma vez", async () => {
  // Só o que sobe de nível dá XP.
  const { xp } = await getProgress(db, "ana");
  expect(await markTodo(db, "ana", "cafeteria", "  No centro ")).toBe(15);
  expect((await getProgress(db, "ana")).xp).toBe(xp + 15);
  expect(await markTodo(db, "ana", "guarda-roupa", "")).toBe(15);
  expect(await markTodo(db, "ana", "guarda-roupa", "")).toBe(0);
  const mine = async () => (await getTodos(db, "ana", { mine: true })).find((b) => b.id === "cafeteria")!;
  expect(await mine()).toMatchObject({ now: 1, level: 1, next: 5, times: [{ key: "cafeteria", day: "2027-02-10", note: "No centro" }] });
  for (let i = 0; i < 4; i++) await markTodo(db, "ana", "cafeteria", "");
  expect(await mine()).toMatchObject({ now: 5, level: 2, next: 15 });
  await saveTodoNote(db, "ana", "cafeteria:3", "Com a Bia", 2027);
  expect((await mine()).times.map((t) => t.note)).toEqual(["No centro", "", "Com a Bia", "", ""]);
  // Quem visita vê a badge, sem a lembrança.
  expect(JSON.stringify(await getProgress(db, "ana"))).not.toContain("centro");
  expect(await done("bia")).toEqual([]);
  await unmarkTodo(db, "bia", "cafeteria", 2027);
  await unmarkTodo(db, "ana", "cafeteria", 2027);
  expect(await mine()).toMatchObject({ now: 4, level: 1 });
  // Em janeiro nada recomeça.
  vi.setSystemTime(at("2028-01-02"));
  await markTodo(db, "ana", "cafeteria", "");
  expect(await mine()).toMatchObject({ now: 5, level: 2 });
  await expect(markTodo(db, "ana", "domingos", "")).rejects.toThrow("sozinho");
  await expect(markTodo(db, "ana", "inventada", "")).rejects.toThrow();
});

test("o feriado abre no dia, vale uma vez por ano e espera quem perdeu a data", async () => {
  const days = (year: number) => ["carnaval", "pascoa", "maes", "pais", "12-24"].map((on) => feastDay(on, year));
  expect(days(2027)).toEqual(["2027-02-06", "2027-03-28", "2027-05-09", "2027-08-08", "2027-12-24"]);
  expect(days(2028)).toEqual(["2028-02-26", "2028-04-16", "2028-05-14", "2028-08-13", "2028-12-24"]);
  const one = async (id: string) => (await getTodos(db, "ana")).find((b) => b.id === id)!;
  await expect(markTodo(db, "ana", "natal", "")).rejects.toThrow("24 de dez. de 2027");
  expect(await one("natal")).toMatchObject({ open: false, comes: "2027-12-24" });
  await markTodo(db, "ana", "carnaval", "");
  await expect(markTodo(db, "ana", "carnaval", "")).rejects.toThrow("26 de fev. de 2028");
  await markTodo(db, "ana", "aniversario", "");
  await expect(markTodo(db, "ana", "aniversario", "")).rejects.toThrow("já fez");

  // Perdeu o Natal de 2027: marca em janeiro, e só uma vez.
  vi.setSystemTime(at("2028-01-03"));
  expect((await one("natal")).open).toBe(true);
  await markTodo(db, "ana", "natal", "");
  await expect(markTodo(db, "ana", "natal", "")).rejects.toThrow("24 de dez. de 2028");
  vi.setSystemTime(at("2028-12-24"));
  await markTodo(db, "ana", "natal", "");
  expect(await one("natal")).toMatchObject({ now: 2, level: 1, next: 3, many: "anos", open: false, comes: "2029-12-24" });
  // As de janeiro e da sexta-feira 13 dá para fazer fora da data.
  await markTodo(db, "ana", "janeiro", "");
  await markTodo(db, "ana", "sexta-13", "");
  expect(await done("ana")).toEqual(["carnaval", "natal", "aniversario", "sexta-13", "janeiro"]);
});

test("as de fé só aparecem para quem usa a leitura bíblica, e contam os capítulos marcados", async () => {
  const faith = async () => (await getProgress(db, "ana")).todos.filter((t) => t.group === "fe");
  expect(await faith()).toEqual([]);
  // Judas tem um capítulo só, e relido não conta de novo.
  await db.insert(schema.bibleRead).values(["2027-02-01", "2027-02-02"].map((day) => ({ userId: "ana", book: "jd", chapter: 1, day })));
  await db.insert(schema.bibleRead).values({ userId: "ana", book: "gn", chapter: 1, day: "2027-02-02" });
  const now = Object.fromEntries((await faith()).map((t) => [t.id, t.now]));
  expect(now).toMatchObject({ "biblia-livro": 1, "biblia-capitulos": 2, versiculo: 0 });
  await setChristian(db, "ana", false);
  expect(await faith()).toEqual([]);
});

test("o app vê a madrugada e a sexta-feira 13", async () => {
  await db.insert(schema.checkin).values([
    { id: crypto.randomUUID(), userId: "ana", day: "2027-02-10", createdAt: new Date("2027-02-10T06:00:00Z") },
    { id: crypto.randomUUID(), userId: "ana", day: "2027-08-13", createdAt: at("2027-08-14") },
  ]);
  expect(await done("ana")).toEqual(["madrugada", "sexta-13"]);
});

test("o app percebe sozinho o que aconteceu, de qualquer ano", async () => {
  const add = async (owner: string, title: string, author: string, genre: string) => (await lib.addBooks(db, owner, [{ title, author, genre }]))[0]!.id;
  vi.setSystemTime(at("2026-11-01"));
  const old = await add("ana", "Duna", "Frank", "Ficção científica");
  const poems = await add("ana", "Mar aberto", "Lia", "Poesia");
  const other = await add("bia", "Duna Messias", "Frank", "Ficção científica");
  const read = (bookId: string, from: string, to: string) => db.insert(schema.reading).values({ userId: "ana", bookId, startedAt: at(from), finishedAt: at(to) });
  // Marcado como lido na arrumação da estante: conta como conhecido, não como terminado.
  await read(old, "2026-11-01", "2026-11-01");
  vi.setSystemTime(at("2027-02-10"));
  expect(await done("ana")).toEqual([]);

  await read(other, "2027-01-02", "2027-02-03");
  expect(await done("ana")).toEqual(["de-outro"]);
  await db.insert(schema.bookPages).values({ key: "maraberto:lia", pages: 90 });
  await read(poems, "2027-01-02", "2027-01-20");
  expect(await done("ana")).toEqual(["janeiro", "curto", "autor-novo", "genero-novo", "de-outro"]);
  await read(old, "2027-02-04", "2027-02-09");
  expect(await done("ana")).toEqual(["janeiro", "curto", "autor-novo", "genero-novo", "uma-palavra", "releitura", "de-outro"]);

  const sundays = ["2026-12-27", "2027-01-03", "2027-01-04"];
  const months = Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, "0")}-15`);
  await db.insert(schema.checkin).values([...sundays, ...months].map((day) => ({ id: crypto.randomUUID(), userId: "ana", day })));
  const count = async (id: string) => (await getTodos(db, "ana")).find((b) => b.id === id)!.now;
  expect(await count("doze-meses")).toBe(1);
  expect(await count("domingos")).toBe(2 + months.filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 0).length);
  // O que o cadastro pode não dizer também pode ser marcado.
  expect(TODOS.filter((t) => t.auto && canMark(t)).map((t) => t.id)).toContain("tijolao");
});
