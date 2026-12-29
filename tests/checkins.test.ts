import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { levelOf, streaks } from "@/lib/badges";
import * as c from "@/lib/checkins";
import { addDays, today } from "@/lib/dates";
import { nextBlock, pause, readSoFar, resume, startClock, tick } from "@/lib/focus-clock";
import { getGoal, getGoals, saveGoal } from "@/lib/goals";
import * as lib from "@/lib/library";
import { rank } from "@/lib/ranking";
import { strength, yearWeeks } from "@/lib/squares";
import * as reads from "@/lib/reading";

let db: Db;
const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const check = (who: string, more: Partial<c.CheckinInput> = {}) =>
  c.saveCheckin(db, who, { id: crypto.randomUUID(), bookId: "", minutes: 0, pages: 0, chapters: 0, note: "", yesterday: false, blocks: 0, ...more });
const goal = { unit: "capitulos", perDay: 2, chapters: 10, names: "", done: 0 };
const plan = { name: "Férias", metric: "minutos", startsOn: today(), endsOn: addDays(today(), 7) };

/** Ana e bia são da mesma família. O caio é amigo da ana. A duda não conhece ninguém. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "amigo"));
});

test("a sequência aguenta até o fim do dia seguinte", () => {
  expect(streaks(["2026-12-27", "2026-12-28"], "2026-12-29")).toEqual({ streak: 2, best: 2 });
  expect(streaks(["2026-12-26", "2026-12-27"], "2026-12-29")).toEqual({ streak: 0, best: 2 });
  expect(streaks(["2026-12-31", "2027-01-01", "2027-01-02", "2026-12-01"], "2027-01-02")).toEqual({ streak: 3, best: 3 });
  expect(streaks([], "2027-01-02")).toEqual({ streak: 0, best: 0 });
});

test("os níveis pedem cada vez mais pontos", () => {
  expect([0, 99, 100, 299, 300].map((p) => levelOf(p).level)).toEqual([1, 1, 2, 2, 3]);
  expect(levelOf(150)).toEqual({ level: 2, from: 100, to: 300 });
});

test("o check-in soma uma vez, mesmo mandado de novo", async () => {
  await check("ana", { yesterday: true });
  const id = crypto.randomUUID();
  const first = await check("ana", { id, minutes: 60 });
  expect(first).toMatchObject({ streak: 2, points: 10 });
  expect(first.badges.map((b) => b.name)).toContain("Aquecimento");
  expect(await check("ana", { id, minutes: 60 })).toMatchObject({ streak: 2, points: 0, badges: [] });
  expect(await c.getStats(db, "ana")).toMatchObject({ minutes: 60, days: 2 });
  await c.deleteCheckin(db, "bia", id);
  expect((await c.getStats(db, "ana")).days).toBe(2);
  await c.deleteCheckin(db, "ana", id);
  expect((await c.getStats(db, "ana")).days).toBe(1);
  await expect(check("ana", { minutes: -1 })).rejects.toThrow();
  await expect(check("ana", { minutes: 1.5 })).rejects.toThrow();
  await expect(check("ana", { blocks: 9 })).rejects.toThrow();
  await expect(check("duda", { bookId: await add("ana", "Duna") })).rejects.toThrow("não encontrado");
});

test("a meta do dia vale uma vez, e apagar o check-in desfaz o progresso", async () => {
  const bookId = await add("ana", "Duna");
  await saveGoal(db, "ana", bookId, goal);
  expect((await reads.getReadingNow(db, "ana")).map((r) => r.bookId)).toEqual([bookId]);
  expect(await check("ana", { bookId, chapters: 1 })).toMatchObject({ goalMet: false, points: 15 });
  const id = crypto.randomUUID();
  expect(await check("ana", { id, bookId, chapters: 1 })).toMatchObject({ goalMet: true, points: 25 });
  expect(await check("ana", { bookId, chapters: 1 })).toMatchObject({ goalMet: false, points: 5 });
  expect(await getGoal(db, "ana", bookId)).toMatchObject({ done: 3, today: 3 });
  await c.deleteCheckin(db, "ana", id);
  expect(await getGoal(db, "ana", bookId)).toMatchObject({ done: 2, today: 2 });
  // Corrigir o que já li não perde os check-ins.
  await saveGoal(db, "ana", bookId, { ...goal, done: 7 });
  expect((await getGoal(db, "ana", bookId))!.done).toBe(7);
  await check("ana", { bookId, chapters: 9 });
  expect((await getGoal(db, "ana", bookId))!.done).toBe(10);
  await reads.finishReading(db, "ana", bookId);
  expect(await getGoals(db, "ana")).toEqual([]);
  await saveGoal(db, "ana", bookId, { ...goal, names: "Um\n\n Dois ", done: 0 });
  expect(await getGoal(db, "ana", bookId)).toMatchObject({ chapters: 2, names: ["Um", "Dois"] });
  await expect(saveGoal(db, "ana", bookId, { ...goal, chapters: 0 })).rejects.toThrow("quantos capítulos");
  await expect(saveGoal(db, "duda", bookId, goal)).rejects.toThrow("não encontrado");
});

test("o ranking tem a minha família e os meus amigos, e a estante antiga não conta", async () => {
  await check("bia", { minutes: 30 });
  await check("caio", { minutes: 50 });
  await check("duda", { minutes: 90 });
  await reads.setRead(db, "bia", [await add("bia", "Velho")], []);
  const novo = await add("bia", "Novo");
  await db.insert(schema.reading).values({ userId: "bia", bookId: novo, startedAt: new Date(Date.now() - 60_000) });
  await reads.finishReading(db, "bia", novo);
  const scores = await c.getMonthRanking(db, "ana");
  expect(rank(scores, "minutos").map((s) => [s.id, s.points, s.place])).toEqual([["caio", 50, 1], ["bia", 30, 2], ["ana", 0, 3]]);
  expect(scores.find((s) => s.id === "bia")).toMatchObject({ livros: 1, pontos: 60 });
  expect((await c.getMonthRanking(db, "caio")).map((s) => s.id)).toEqual(["caio"]);
});

test("o livro do check-in só aparece para quem pode ver", async () => {
  const bookId = await add("bia", "Diário");
  await check("ana", { bookId });
  expect((await c.getFeed(db, "bia"))[0]!.book).toMatchObject({ title: "Diário", href: `/livro/${bookId}` });
  expect((await c.getFeed(db, "caio"))[0]!.book).toMatchObject({ title: "Diário", href: null });
  await db.update(schema.book).set({ privacy: "escondido" }).where(eq(schema.book.id, bookId));
  expect((await c.getFeed(db, "caio"))[0]!.book).toBeNull();
  expect((await c.getFeed(db, "ana"))[0]!.book).toBeNull();
  expect(await c.getFeed(db, "duda")).toEqual([]);
});

test("desafio: só entra quem foi chamado e aceitou", async () => {
  const id = await c.createChallenge(db, "ana", { ...plan, people: ["bia", "caio", "duda"] });
  expect(await c.getChallengeInvites(db, "duda")).toEqual([]);
  await expect(c.answerChallenge(db, "duda", id, true)).rejects.toThrow("não vale");
  expect(await c.getChallenge(db, "bia", id)).toBeNull();
  await c.answerChallenge(db, "bia", id, true);
  await c.answerChallenge(db, "caio", id, false);
  await check("bia", { minutes: 10 });
  const found = (await c.getChallenge(db, "bia", id))!;
  expect(found.scores.map((s) => [s.id, s.minutos])).toEqual([["ana", 0], ["bia", 10]]);
  expect(found.waiting).toEqual([]);
  await expect(c.updateChallenge(db, "bia", id, { ...plan, people: [] })).rejects.toThrow("Só quem criou");
  await expect(c.deleteChallenge(db, "bia", id)).rejects.toThrow("Só quem criou");
  await expect(c.createChallenge(db, "ana", { ...plan, endsOn: "2026-02-31", people: [] })).rejects.toThrow("começo e o fim");
  await expect(c.leaveChallenge(db, "ana", id)).rejects.toThrow("Você criou");
  // Encerrado, quem ficou em primeiro ganha a vitória, se teve com quem disputar.
  await check("ana", { minutes: 5 });
  await db.update(schema.challenge).set({ startsOn: addDays(today(), -5), endsOn: addDays(today(), -1) }).where(eq(schema.challenge.id, id));
  await db.update(schema.checkin).set({ day: addDays(today(), -1) });
  expect([(await c.getStats(db, "bia")).wins, (await c.getStats(db, "ana")).wins]).toEqual([1, 0]);
});

test("o check-in de outra parte do app atualiza o mesmo dia", async () => {
  const day = { source: "biblia", day: today(), note: "Gênesis 1" };
  await c.setDayCheckin(db, "ana", { ...day, chapters: 1 });
  await c.setDayCheckin(db, "ana", { ...day, chapters: 3 });
  expect(await c.getStats(db, "ana")).toMatchObject({ days: 1, chapters: 3, points: 25 });
  await c.setDayCheckin(db, "ana", { ...day, chapters: 0 });
  expect((await c.getStats(db, "ana")).days).toBe(0);
  await expect(c.setDayCheckin(db, "ana", { ...day, day: addDays(today(), 1), chapters: 1 })).rejects.toThrow("Dia inválido");
});

test("o relógio soma só a leitura, e um celular largado conta um bloco", () => {
  const min = 60_000;
  const start = startClock("x", "25", "", 0);
  const paused = pause(start, 10 * min);
  expect(readSoFar(paused, 99 * min)).toBe(10 * min);
  const back = resume(paused, 100 * min);
  const rest = tick(back, 116 * min);
  expect(rest).toMatchObject({ phase: "pausa", blocks: 1, since: 115 * min });
  const left = tick(start, 500 * min);
  expect(left).toMatchObject({ phase: "espera", blocks: 1 });
  expect(readSoFar(left, 900 * min)).toBe(25 * min);
  expect(readSoFar(nextBlock(left, 900 * min), 905 * min)).toBe(30 * min);
  expect(readSoFar(tick(startClock("x", "livre", "", 0), 999 * min), 999 * min)).toBe(180 * min);
});

test("os quadradinhos vão até hoje e ficam mais fortes com mais leitura", () => {
  const weeks = yearWeeks("2026-12-29");
  expect([weeks.length, weeks[0]![0], weeks.at(-1)]).toEqual([53, "2025-12-28", ["2026-12-27", "2026-12-28", "2026-12-29"]]);
  const none = { minutes: 0, pages: 0, chapters: 0, goalMet: false };
  expect([undefined, none, { ...none, chapters: 1 }, { ...none, goalMet: true }, { ...none, minutes: 60 }].map(strength)).toEqual([0, 1, 2, 3, 4]);
});
