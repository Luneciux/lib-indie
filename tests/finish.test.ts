import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getProgress, getStats, saveCheckin } from "@/lib/checkins";
import { today } from "@/lib/dates";
import { finishBook, getFinish } from "@/lib/finish";
import { saveGoal } from "@/lib/goals";
import * as lib from "@/lib/library";
import { getLoanNotices, joinQueue } from "@/lib/lending";
import * as reads from "@/lib/reading";
import { getRetroBooks, saveYear } from "@/lib/retro-books";
import * as plans from "@/lib/roadmaps";
import { getShelfItems } from "@/lib/shelf-items";
import { getWishList, setWish } from "@/lib/wishes";

let db: Db;
const add = async (title: string) => ({ ...(await lib.addBooks(db, "ana", [{ title }]))[0]!, title, author: "" });
const check = (bookId: string, more = {}) => saveCheckin(db, "ana", { id: crypto.randomUUID(), bookId, minutes: 0, pages: 0, chapters: 0, note: "", yesterday: false, blocks: 0, ...more });
const open = async () => (await reads.getReadShelf(db, "ana")).filter((b) => b.reading).map((b) => b.title);

beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "caio"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "amigo"));
});

test("terminar conta o dia, os pontos e a badge, e dois toques valem um", async () => {
  const book = await add("Duna");
  await finishBook(db, "ana", book.id);
  await finishBook(db, "ana", book.id);
  expect(await getStats(db, "ana")).toMatchObject({ points: 60, streak: 1, books: 1 });
  expect(await db.select().from(schema.reading)).toHaveLength(1);
  const end = await getFinish(db, "ana", book);
  expect(end).toMatchObject({ day: today(), days: 1, points: 60 + end!.badges.length * 15, streak: 1 });
  expect(end!.badges.map((b) => b.name)).toContain("Estreia");
  // Desmarcar tira também o dia.
  await reads.setRead(db, "ana", [], [book.id]);
  expect(await getStats(db, "ana")).toMatchObject({ points: 0, streak: 0 });
  expect(await getFinish(db, "ana", book)).toBeNull();
});

test("o check-in abre a leitura uma vez, e terminar depois vale os pontos do livro", async () => {
  const book = await add("Iracema");
  await check(book.id, { minutes: 20, pages: 12 });
  expect(await open()).toEqual(["Iracema"]);
  await finishBook(db, "ana", book.id);
  const end = await getFinish(db, "ana", book);
  expect(end).toMatchObject({ minutes: 20, pages: 12, days: 1, points: 50 + end!.badges.length * 15 });
  // Quem já leu não volta para Estou lendo só por marcar um dia.
  await check(book.id);
  expect(await open()).toEqual([]);
});

test("quem marcou que leu faz tempo não ganha festa nem pontos", async () => {
  const book = await add("Antigo");
  await reads.setRead(db, "ana", [book.id], []);
  expect(await getFinish(db, "ana", book)).toBeNull();
  expect(await getStats(db, "ana")).toMatchObject({ points: 0, books: 1 });
});

test("terminar pelo plano, sem página anotada, vale igual, e dá para desfazer", async () => {
  const book = await add("Do plano");
  const id = await plans.createRoadmap(db, "ana", { name: "", startsOn: today(), weekdays: [0, 1, 2, 3, 4, 5, 6], pace: 4, bible: [], bibleEndsOn: null, bibleMixed: false, bibleAgain: false } as never, [{ title: "", author: "", coverUrl: null, bookId: book.id }]);
  const item = (await plans.getRoadmap(db, "ana", id))!.items[0]!.id;
  expect(await plans.finishPlanBook(db, "ana", item)).toBe(book.id);
  expect(await getStats(db, "ana")).toMatchObject({ points: 60, streak: 1 });
  await plans.reopenPlanBook(db, "ana", item);
  expect(await getStats(db, "ana")).toMatchObject({ points: 0, streak: 0 });
  expect(await open()).toEqual([]);
});

test("não dá para marcar mais capítulos do que faltam, e repetir o mesmo envio não dá erro", async () => {
  const book = await add("Curto");
  await saveGoal(db, "ana", book.id, { unit: "capitulos", perDay: 1, chapters: 12, names: "", done: 0 });
  await expect(check(book.id, { chapters: 200 })).rejects.toThrow("faltam só 12 capítulos");
  const id = crypto.randomUUID();
  await check(book.id, { id, chapters: 12 });
  await check(book.id, { id, chapters: 12 });
  await expect(check(book.id, { chapters: 1 })).rejects.toThrow("todos os capítulos");
  expect((await getStats(db, "ana")).chapters).toBe(12);
});

test("Quero ler não mostra o que já li", async () => {
  const book = await add("Desejado");
  await setWish(db, "ana", { title: "Desejado", author: "", coverUrl: null }, true);
  await setWish(db, "ana", { title: "De fora", author: "", coverUrl: null }, true);
  expect(await getWishList(db, "ana")).toHaveLength(2);
  await finishBook(db, "ana", book.id);
  expect((await getWishList(db, "ana")).map((w) => w.title)).toEqual(["De fora"]);
});

test("o dono vê o pedido do amigo mesmo com o livro emprestado, e o que está comigo não está fora", async () => {
  const book = await add("Pedido");
  await db.insert(schema.loan).values({ bookId: book.id, borrowerName: "Zé", lentBy: "ana" } as never);
  await joinQueue(db, "caio", book.id);
  expect((await getLoanNotices(db, "ana")).wanted).toMatchObject([{ title: "Pedido", first: "caio", holder: "Zé" }]);
  expect((await getShelfItems(db, "ana")).items[0]).toMatchObject({ withWhom: "Zé", withMe: false });
});

test("fora das métricas, o livro fica como lido e não conta em nada, até a pessoa mudar de ideia", async () => {
  const [old, other] = [await add("Antigo"), await add("Outro")];
  const before = await getProgress(db, "ana");
  await reads.setRead(db, "ana", [old.id], [], false);
  await db.insert(schema.review).values({ userId: "ana", bookId: old.id, answers: {}, comment: "Bom" });
  expect((await reads.getReadShelf(db, "ana")).find((b) => b.id === old.id)).toMatchObject({ read: true });
  expect(await getStats(db, "ana")).toMatchObject({ books: 0, authors: 0, letters: 0, points: 0, reviews: 1 });
  await db.delete(schema.review);
  expect((await getProgress(db, "ana")).xp).toBe(before.xp);
  expect(await getRetroBooks(db, "ana")).toEqual([]);
  expect(await reads.getMetrics(db, "ana", [old.id])).toEqual({ read: true, counts: false, finished: false });
  // Dito o ano, entra na retrospectiva e continua fora das badges.
  await saveYear(db, "ana", 2025, [old.id]);
  expect((await getRetroBooks(db, "ana")).map((b) => b.months)).toEqual([["2025"]]);
  expect((await getStats(db, "ana")).books).toBe(0);

  await reads.setCounts(db, "ana", old.id, true);
  expect(await getStats(db, "ana")).toMatchObject({ books: 1, points: 0 });
  await reads.setCounts(db, "ana", old.id, false);
  expect((await getStats(db, "ana")).books).toBe(0);
  // Ler de novo e terminar conta, e aí só sai pelo histórico.
  await reads.startReading(db, "ana", old.id);
  await new Promise((r) => setTimeout(r, 5));
  await finishBook(db, "ana", old.id);
  expect(await getStats(db, "ana")).toMatchObject({ books: 1, points: 60, rereads: 1 });
  await expect(reads.setCounts(db, "ana", old.id, false)).rejects.toThrow("histórico");

  // O que estava em Estou lendo e foi só marcado também não conta, nem vale pontos.
  await reads.startReading(db, "ana", other.id);
  await new Promise((r) => setTimeout(r, 5));
  await reads.setRead(db, "ana", [other.id], [], false);
  expect(await getStats(db, "ana")).toMatchObject({ books: 1, points: 60 });
});
