import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { BADGES, stageOf } from "@/lib/badges";
import { getStats, saveCheckin } from "@/lib/checkins";
import { today } from "@/lib/dates";
import { fastReads, habitsOf, sameAuthorMost, type Log } from "@/lib/habits";
import { finishBook } from "@/lib/finish";
import * as lib from "@/lib/library";
import { getActivity } from "@/lib/profile-activity";

const log = (day: string, more: Partial<Log> = {}): Log => ({ day, minutes: 0, pages: 0, chapters: 0, noted: false, title: null, createdAt: new Date(`${day}T15:30:00Z`), ...more });

test("as que olham a hora, o dia da semana e o mês", () => {
  const log = (day: string, utc: string, more = {}) => ({ day, minutes: 0, pages: 0, chapters: 0, noted: false, title: null, createdAt: new Date(`${day}T${utc}:00Z`), ...more });
  // 4 a 10 de janeiro de 2027, de segunda a domingo.
  const week = Array.from({ length: 7 }, (_, i) => log(`2027-01-${String(4 + i).padStart(2, "0")}`, "18:00", { minutes: 5, pages: 30 }));
  const all = [...week, log("2027-01-08", "23:00", { minutes: 60, pages: 40, chapters: 3 }), log("2027-01-12", "05:00")];
  expect(habitsOf(all)).toMatchObject({ fullWeeks: 1, mondays: 1, bestMonth: 8, afternoons: 7, nightsIn: 1, sleepless: 1, longSits: 1, sips: 7, mostPages: 70, mostChapters: 3 });
});

test("os jeitos de ler saem dos check-ins", () => {
  // 26 e 27 de dezembro de 2026 são sábado e domingo.
  const logs = [
    log("2026-12-10", { minutes: 40, title: "Duna", noted: true }),
    log("2026-12-10", { minutes: 50, title: "Ilha" }),
    log("2026-12-17", { title: "Duna" }),
    log("2026-12-25"),
    log("2026-12-26"),
    log("2026-12-27", { createdAt: new Date("2026-12-28T15:30:00Z") }),
    log("2027-01-01"),
  ];
  // Do dia 10 ao 17 foram seis dias parados; do 17 ao 25, sete.
  expect(habitsOf(logs)).toMatchObject({ longest: 90, juggled: 2, weekends: 1, returns: 1, lunches: 6, notes: 1, months: 2, feasts: 2 });
  expect(habitsOf([])).toMatchObject({ longest: 0, juggled: 0, weekends: 0, returns: 0, lunches: 0, notes: 0, months: 0, feasts: 0 });
});

test("relâmpago pede leitura de verdade, em até três dias", () => {
  const read = (title: string, from: string, to: string) => ({ title, startedAt: new Date(`${from}T15:00:00Z`), finishedAt: new Date(`${to}T15:00:00Z`) });
  const finished = [read("Duna", "2026-12-10", "2026-12-12"), read("Ilha", "2026-12-10", "2026-12-13"), read("Mar", "2026-12-10", "2026-12-10")];
  expect(fastReads(finished, [log("2026-12-11", { title: "Duna", pages: 30 }), log("2026-12-11", { title: "Ilha", pages: 30 }), log("2026-12-10", { title: "Mar" })])).toBe(1);
});

test("o autor conta cada livro uma vez, e livro sem autor fica de fora", () => {
  expect(sameAuthorMost([{ title: "A", author: "Lia" }, { title: "a", author: "lia" }, { title: "B", author: "Lia" }, { title: "C", author: "" }, { title: "D", author: "" }, { title: "E", author: "" }])).toBe(2);
});

test("cada badge tem id próprio e níveis que sobem, e a medalha muda de fase", () => {
  expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  for (const { tiers } of BADGES) expect(tiers.map(([goal]) => goal)).toEqual([...new Set(tiers.map(([goal]) => goal))].sort((a, b) => a - b));
  expect([1, 2, 3, 9, 10, 19, 20, 80].map((n) => stageOf(n).id)).toEqual(["bronze", "bronze", "prata", "ouro", "esmeralda", "rubi", "diamante", "diamante"]);
});

test("notas, sagas, páginas e empréstimos viram badge, e o amigo não vê as de empréstimo", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  const books = await lib.addBooks(db, "ana", ["Duna 1", "Duna 2", "Mar"].map((title) => ({ title, author: title === "Mar" ? "Rui" : "Lia" })));
  const [one, two, sea] = books.map((b) => b.id) as [string, string, string];
  const [set] = await db.insert(schema.bookSet).values({ name: "Duna", kind: "serie" }).returning();
  await db.insert(schema.bookSetItem).values([one, two].map((bookId, position) => ({ bookId, setId: set!.id, position })));
  await db.insert(schema.bookPages).values({ key: "duna1:lia", pages: 700 });
  await db.insert(schema.review).values([{ userId: "ana", bookId: one, answers: {}, score: 100 }, { userId: "ana", bookId: sea, answers: {}, score: 30 }]);
  expect(await getStats(db, "ana")).toMatchObject({ sagas: 0, heavy: 1, tens: 1, harsh: 1, lent: 0 });
  await finishBook(db, "ana", two);
  await db.insert(schema.loan).values([
    { bookId: one, borrowerId: "bia", borrowerName: "bia", dueOn: today(), returnedAt: new Date() },
    { bookId: two, borrowerId: "bia", borrowerName: "bia", dueOn: "2026-01-01", returnedAt: new Date() },
  ]);
  // O recado que o app escreve no fim do livro não é da pessoa.
  expect(await getStats(db, "ana")).toMatchObject({ sagas: 1, sameAuthor: 2, lent: 2, returned: 0, notes: 0 });
  expect(await getStats(db, "bia")).toMatchObject({ lent: 0, returned: 1 });
  const seen = async (family: boolean) => (await getActivity(db, "ana", { family })).badges.map((b) => b.id);
  expect(await seen(true)).toContain("emprestou");
  expect(await seen(false)).not.toContain("emprestou");
  const { xp, points } = await getActivity(db, "ana");
  expect(xp.reduce((n, x) => n + x.sum, 0)).toBe(points);
});

test("o check-in conta quando a pessoa sobe de nível", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "ana", email: "ana@example.com" });
  const check = (chapters: number) => saveCheckin(db, "ana", { id: crypto.randomUUID(), bookId: "", minutes: 0, pages: 0, chapters, note: "", yesterday: false, blocks: 0 });
  expect((await check(1)).levelUp).toBeUndefined();
  expect((await check(20)).levelUp).toBe(2);
});
