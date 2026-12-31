import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { canMark, feastDay, YEAR_GOALS } from "@/lib/year-badges";
import { getBadges, getYearBadges, markYearBadge, saveYearNote, unmarkYearBadge } from "@/lib/year-marks";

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

test("são 100, sem repetir nome nem id", () => {
  expect(YEAR_GOALS).toHaveLength(100);
  for (const key of ["id", "name", "icon"] as const) expect(new Set(YEAR_GOALS.map((g) => g[key])).size).toBe(100);
});

test("a pessoa marca cada vez que faz, o nível sobe, e ela muda ou desfaz uma vez", async () => {
  await markYearBadge(db, "ana", "cafeteria", "  No centro ");
  const mine = async () => (await getYearBadges(db, "ana", { mine: true })).badges.find((b) => b.id === "cafeteria")!;
  expect(await mine()).toMatchObject({ now: 1, level: 1, next: 5, times: [{ key: "cafeteria", day: "2027-02-10", note: "No centro" }] });
  for (let i = 0; i < 4; i++) await markYearBadge(db, "ana", "cafeteria", "");
  expect(await mine()).toMatchObject({ now: 5, level: 2, next: 15 });
  await saveYearNote(db, "ana", "cafeteria:3", "Com a Bia", 2027);
  expect((await mine()).times.map((t) => t.note)).toEqual(["No centro", "", "Com a Bia", "", ""]);
  // Quem visita vê a badge, sem a lembrança.
  expect(JSON.stringify(await getYearBadges(db, "ana"))).not.toContain("centro");
  expect(await done("bia")).toEqual([]);
  await unmarkYearBadge(db, "bia", "cafeteria");
  await unmarkYearBadge(db, "ana", "cafeteria");
  expect(await mine()).toMatchObject({ now: 4, level: 1 });
  await markYearBadge(db, "ana", "cafeteria", "");
  expect((await mine()).now).toBe(5);
  await expect(markYearBadge(db, "ana", "doze", "")).rejects.toThrow("sozinho");
  await expect(markYearBadge(db, "ana", "inventada", "")).rejects.toThrow();
});

test("perdeu a data, ainda vale: no mesmo ano ou depois que ele acaba", async () => {
  await markYearBadge(db, "ana", "carnaval", "");
  await expect(markYearBadge(db, "ana", "carnaval", "")).rejects.toThrow("já fez");
  // Janeiro e a sexta-feira 13 o app vê sozinho, mas dá para fazer fora da data.
  vi.setSystemTime(at("2027-10-02"));
  await markYearBadge(db, "ana", "janeiro", "");
  await markYearBadge(db, "ana", "sexta-13", "");
  vi.setSystemTime(at("2028-01-03"));
  await markYearBadge(db, "ana", "natal", "", 2027);
  expect(await done("ana", { year: 2027 })).toEqual(["carnaval", "natal", "sexta-13", "janeiro"]);
  expect(await done("ana")).toEqual([]);
  await expect(markYearBadge(db, "ana", "natal", "", 2028)).rejects.toThrow("24 de dez");
  await expect(markYearBadge(db, "ana", "sebo", "", 2029)).rejects.toThrow("aberto");
  await expect(markYearBadge(db, "ana", "sebo", "", 2026)).rejects.toThrow("aberto");
  // De sempre: o feriado conta em anos.
  vi.setSystemTime(at("2028-12-25"));
  await markYearBadge(db, "ana", "natal", "");
  await markYearBadge(db, "ana", "sebo", "");
  const ever = (await getBadges(db, "ana")).goals;
  expect(ever.find((b) => b.id === "natal")).toMatchObject({ now: 2, level: 1, next: 3, many: "anos" });
  expect(ever.find((b) => b.id === "sebo")).toMatchObject({ now: 1, level: 1 });
});

test("as datas móveis caem no dia certo, e o feriado só abre no dia", async () => {
  const days = (year: number) => ["carnaval", "pascoa", "maes", "pais", "12-24"].map((on) => feastDay(on, year));
  expect(days(2027)).toEqual(["2027-02-06", "2027-03-28", "2027-05-09", "2027-08-08", "2027-12-24"]);
  expect(days(2028)).toEqual(["2028-02-26", "2028-04-16", "2028-05-14", "2028-08-13", "2028-12-24"]);
  await markYearBadge(db, "ana", "carnaval", "");
  await expect(markYearBadge(db, "ana", "natal", "")).rejects.toThrow("24 de dez");
  vi.setSystemTime(at("2027-12-25"));
  await markYearBadge(db, "ana", "natal", "");
  expect(await done("ana")).toEqual(["carnaval", "natal"]);
});

test("as que crescem contam só o ano, e a de sempre soma tudo", async () => {
  const shelf = await lib.addBooks(db, "ana", ["Um", "Dois", "Três"].map((title) => ({ title, author: "Lia", genre: "Romance" })));
  const read = (i: number, from: string, to: string) => db.insert(schema.reading).values({ userId: "ana", bookId: shelf[i]!.id, startedAt: at(from), finishedAt: at(to) });
  await read(0, "2026-12-01", "2026-12-20");
  await read(1, "2026-12-28", "2027-01-05");
  await read(2, "2027-01-08", "2027-01-08");
  const days = ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];
  await db.insert(schema.checkin).values(days.map((day) => ({ id: crypto.randomUUID(), userId: "ana", day, minutes: 10 })));
  const of = async (year?: number) => {
    const { growing, goals } = await getBadges(db, "ana", { year });
    const now = (id: string) => growing.find((b) => b.id === id)!.now;
    return [now("livros"), now("sequencia"), goals.length > 0];
  };
  expect(await of(2026)).toEqual([1, 3, false]);
  // Livro arrumado como lido no mesmo instante não é leitura do ano.
  expect(await of(2027)).toEqual([1, 3, true]);
  expect(await of()).toEqual([3, 6, true]);
});

test("o app vê a madrugada e a sexta-feira 13", async () => {
  await db.insert(schema.checkin).values([
    { id: crypto.randomUUID(), userId: "ana", day: "2027-02-10", createdAt: new Date("2027-02-10T06:00:00Z") },
    { id: crypto.randomUUID(), userId: "ana", day: "2027-08-13", createdAt: at("2027-08-14") },
  ]);
  expect(await done("ana")).toEqual(["madrugada", "sexta-13"]);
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
