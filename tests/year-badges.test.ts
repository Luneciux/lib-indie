import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { canMark, YEAR_GOALS } from "@/lib/year-badges";
import { getYearBadges, markYearBadge, unmarkYearBadge } from "@/lib/year-marks";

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

const done = async (who: string, options = {}) => (await getYearBadges(db, who, options)).badges.filter((b) => b.done).map((b) => b.id);

test("são 50, sem repetir nome nem id", () => {
  expect(YEAR_GOALS).toHaveLength(50);
  for (const key of ["id", "name", "icon"] as const) expect(new Set(YEAR_GOALS.map((g) => g[key])).size).toBe(50);
});

test("a pessoa marca o que só ela sabe, troca a lembrança e desmarca", async () => {
  await markYearBadge(db, "ana", "cafeteria", "  No centro ");
  await markYearBadge(db, "ana", "cafeteria", "No centro, com a Bia");
  const mine = (await getYearBadges(db, "ana", { mine: true })).badges.find((b) => b.id === "cafeteria")!;
  expect(mine).toMatchObject({ done: true, mark: { day: "2027-02-10", note: "No centro, com a Bia" } });
  // Quem visita vê a badge, sem a lembrança.
  expect(JSON.stringify(await getYearBadges(db, "ana"))).not.toContain("centro");
  expect(await done("bia")).toEqual([]);
  await unmarkYearBadge(db, "bia", "cafeteria");
  expect(await done("ana")).toEqual(["cafeteria"]);
  await unmarkYearBadge(db, "ana", "cafeteria");
  expect(await done("ana")).toEqual([]);
  await expect(markYearBadge(db, "ana", "doze", "")).rejects.toThrow("sozinho");
  await expect(markYearBadge(db, "ana", "inventada", "")).rejects.toThrow();
});

test("cada ano começa do zero, e antes do primeiro não dá para marcar", async () => {
  await markYearBadge(db, "ana", "sebo", "");
  vi.setSystemTime(at("2028-01-02"));
  expect(await done("ana")).toEqual([]);
  expect(await done("ana", { year: 2027 })).toEqual(["sebo"]);
  vi.setSystemTime(at("2026-12-31"));
  expect(await getYearBadges(db, "ana")).toMatchObject({ year: 2027, started: false });
  await expect(markYearBadge(db, "ana", "sebo", "")).rejects.toThrow("1º de janeiro");
});

test("o app percebe sozinho o que aconteceu no ano", async () => {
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

  await db.insert(schema.loan).values({ bookId: poems, borrowerName: "Vizinho", lentAt: at("2027-02-01") });
  expect(await done("ana")).toContain("empresta");
  expect(await done("ana", { family: false })).not.toContain("empresta");
  await db.insert(schema.checkin).values(["2026-12-31", "2027-01-01", "2027-01-03", "2027-01-10"].map((day) => ({ id: crypto.randomUUID(), userId: "ana", day })));
  const count = async (id: string) => (await getYearBadges(db, "ana")).badges.find((b) => b.id === id)!.now;
  expect([await count("cem-dias"), await count("domingos"), await count("doze-meses"), await count("trinta"), await count("doze")]).toEqual([3, 2, 1, 1, 3]);
  // O que o cadastro pode não dizer também pode ser marcado.
  expect(YEAR_GOALS.filter((g) => g.auto && canMark(g)).map((g) => g.id)).toContain("tijolao");
});
