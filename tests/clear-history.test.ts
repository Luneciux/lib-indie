import { PGlite } from "@electric-sql/pglite";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getBibleReads, markChapters } from "@/lib/bible-reads";
import { getBookStory } from "@/lib/book-story";
import { getStats, saveCheckin } from "@/lib/checkins";
import { clearBookHistory, clearMyHistory, countClearable } from "@/lib/clear-history";
import { addDays, today } from "@/lib/dates";
import { saveEssay } from "@/lib/essays";
import { getGoals, saveGoal } from "@/lib/goals";
import * as lib from "@/lib/library";
import { EVERY_DAY } from "@/lib/plan-days";
import { quizKey } from "@/lib/quiz";
import * as reads from "@/lib/reading";
import * as plans from "@/lib/roadmaps";

let db: Db;
let narnia: string;
let duna: string;
const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const log = (userId: string, bookId: string, extra = {}) =>
  saveCheckin(db, userId, { id: crypto.randomUUID(), bookId, minutes: 20, pages: 0, chapters: 0, note: "", yesterday: false, blocks: 0, ...extra });
const count = (table: Parameters<Db["$count"]>[0]) => db.$count(table);
const shelf = async (id: string, who = "ana") => (await reads.getReadShelf(db, who)).find((b) => b.id === id)!;

/** Ana e bia moram na mesma família, e as duas leem os mesmos livros. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  [narnia, duna] = [await add("ana", "As Crônicas de Nárnia"), await add("ana", "Duna")];
});

async function readNarnia() {
  await saveGoal(db, "ana", narnia, { unit: "capitulos", perDay: 1, chapters: 10, names: "", done: 0 });
  await log("ana", narnia, { chapters: 2, blocks: 1, note: "O guarda-roupa" });
  await new Promise((r) => setTimeout(r, 5));
  await reads.finishReading(db, "ana", narnia);
  await reads.saveReview(db, "ana", narnia, { answers: { geral: 5 }, comment: "" });
  await saveEssay(db, "ana", narnia, { title: "Aslam", body: "Rugiu." });
  const key = quizKey({ title: "As Crônicas de Nárnia", author: "" });
  await db.insert(schema.bookQuiz).values({ key, questions: [{ text: "?", options: ["a", "b", "c", "d"], answer: 1 }] }).onConflictDoNothing();
  await db.insert(schema.quizResult).values({ key, userId: "ana", answers: [1], day: today() });
}

test("a história junta leitura, cronômetro, badges, meta, nota, resenha e quiz, e é só minha", async () => {
  await readNarnia();
  await log("bia", narnia, { note: "da bia" });
  const story = await getBookStory(db, "ana", { id: narnia, title: "As Crônicas de Nárnia", author: "" });
  const titles = story.items.map((i) => i.title);
  for (const t of ["Entrou na sua estante", "Você começou a ler", "Você leu com o cronômetro", "Você terminou de ler", "Você criou uma meta", "Você deu nota 10", "Você publicou uma resenha", "Você respondeu ao quiz do livro"]) expect(titles).toContain(t);
  const read = story.items.find((i) => i.icon === "timer")!;
  expect(read).toMatchObject({ day: today(), detail: "20 minutos, 2 capítulos, 1 bloco de foco, meta do dia batida", note: "O guarda-roupa" });
  expect(read.won!.map((w) => w.name)).toEqual(expect.arrayContaining(["Capítulo um", "Primeiro foco", "Meta batida"]));
  expect(JSON.stringify(story)).not.toContain("da bia");
  // Dia 10, meta 20, dois capítulos 10 e o livro 50.
  expect(story.clear).toMatchObject({ points: 90, review: true, essay: true });
  expect(story.clear!.badges.map((b) => b.name)).toContain("Estreia");

  const untouched = await getBookStory(db, "bia", { id: duna, title: "Duna", author: "" });
  expect(untouched).toMatchObject({ items: [], clear: null });
});

test("limpar um livro tira tudo o que fiz com ele, e só isso", async () => {
  await readNarnia();
  // Este check-in ganhou uma badge que só existia por causa do outro livro.
  await log("ana", duna, { chapters: 23 });
  await log("bia", narnia);
  await reads.saveReview(db, "bia", narnia, { answers: { geral: 3 }, comment: "" });
  const plan = await plans.createRoadmap(db, "ana", { name: "2027", startsOn: today(), weekdays: EVERY_DAY, pace: 4, bible: [], bibleEndsOn: null, bibleMixed: false, bibleAgain: false }, [{ bookId: narnia, title: "As Crônicas de Nárnia", author: "", coverUrl: null }]);
  await db.update(schema.roadmapBook).set({ page: 80, pageOn: today(), doneOn: today() });
  const wonBy = async () => (await db.select({ won: schema.checkin.won }).from(schema.checkin).where(and(eq(schema.checkin.userId, "ana"), eq(schema.checkin.bookId, duna))))[0]!.won;
  expect(await wonBy()).toContain("capitulos:2");

  await db.insert(schema.readYear).values([narnia, duna].flatMap((bookId) => ["ana", "bia"].map((userId) => ({ userId, bookId, year: 2026, wasRead: true }))));
  expect((await getBookStory(db, "ana", { id: narnia, title: "As Crônicas de Nárnia", author: "" })).totals[0]).toBe("Lido em 2026");

  await clearBookHistory(db, "ana", narnia, { review: true, essay: true });
  expect(await count(schema.readYear)).toBe(3);
  expect(await wonBy()).toEqual([]);
  expect(await getStats(db, "ana")).toMatchObject({ chapters: 23, books: 0, reviews: 0, blocks: 0, goals: 0, points: 125 });
  expect(await shelf(narnia)).toMatchObject({ read: false, reading: false, reviewed: false });
  expect([await count(schema.essay), await count(schema.quizResult), await count(schema.readingGoal), await count(schema.bookQuiz)]).toEqual([0, 0, 0, 1]);
  expect((await plans.getRoadmap(db, "ana", plan))!.items[0]).toMatchObject({ page: 0, pageOn: null, doneOn: null });
  expect(await shelf(narnia, "bia")).toMatchObject({ reviewed: true });
  expect(await getStats(db, "bia")).toMatchObject({ days: 1, reviews: 1 });
  // Sobra só a entrada na estante.
  expect(await getBookStory(db, "ana", { id: narnia, title: "As Crônicas de Nárnia", author: "" })).toMatchObject({ items: [{ key: "estante" }], clear: null });
});

test("limpar um livro pode guardar a nota e a resenha, e não vale para livro que não vejo", async () => {
  await readNarnia();
  await clearBookHistory(db, "ana", narnia, { review: false, essay: false });
  expect(await shelf(narnia)).toMatchObject({ read: true, reviewed: true });
  expect([await count(schema.checkin), await count(schema.reading), await count(schema.essay)]).toEqual([0, 0, 1]);
  await db.insert(schema.user).values({ id: "caio", name: "caio", email: "caio@example.com" });
  await expect(clearBookHistory(db, "caio", narnia, { review: true, essay: true })).rejects.toThrow("não encontrado");
});

test("limpar a conta respeita o que foi marcado e o dia", async () => {
  const before = new Date(Date.now() - 3 * 86_400_000);
  await readNarnia();
  await reads.setRead(db, "ana", [duna], []);
  await markChapters(db, "ana", "gn", [1, 2], "hoje");
  await markChapters(db, "ana", "gn", [3], "antes");
  await log("bia", duna);
  // Antigos: um check-in e um livro começado há três dias, que terminou hoje.
  const old = await add("ana", "Iracema");
  await db.insert(schema.checkin).values({ id: crypto.randomUUID(), userId: "ana", bookId: old, day: addDays(today(), -3), minutes: 5, createdAt: before });
  await db.insert(schema.reading).values({ userId: "ana", bookId: old, startedAt: before, finishedAt: new Date() });

  expect(await countClearable(db, "ana")).toEqual({
    hoje: { ritmo: 3, biblia: 2, leituras: 2, lidos: 1, avaliacoes: 1, resenhas: 1 },
    tudo: { ritmo: 4, biblia: 2, leituras: 2, lidos: 1, avaliacoes: 1, resenhas: 1 },
  });
  await expect(clearMyHistory(db, "ana", { parts: ["nada"], todayOnly: true })).rejects.toThrow("Escolha");

  await clearMyHistory(db, "ana", { parts: ["ritmo"], todayOnly: true });
  expect(await countClearable(db, "ana")).toMatchObject({ hoje: { ritmo: 0, biblia: 2, leituras: 2, lidos: 1, avaliacoes: 1, resenhas: 1 }, tudo: { ritmo: 1 } });
  // Sobram o dia da Bíblia e o de três dias atrás.
  expect(await getStats(db, "ana")).toMatchObject({ days: 2, chapters: 2, blocks: 0 });
  expect(await getGoals(db, "ana")).toEqual([]);

  await clearMyHistory(db, "ana", { parts: ["biblia", "leituras"], todayOnly: true });
  expect((await getBibleReads(db, "ana")).map((r) => r.chapter)).toEqual([3]);
  expect(await shelf(old)).toMatchObject({ reading: true, read: false });
  expect(await shelf(duna)).toMatchObject({ read: true });

  await db.insert(schema.readYear).values(["ana", "bia"].map((userId) => ({ userId, bookId: old, year: 2026, wasRead: true })));
  expect((await countClearable(db, "ana")).tudo.lidos).toBe(2);
  await clearMyHistory(db, "ana", { parts: ["ritmo", "leituras", "lidos", "avaliacoes", "resenhas"], todayOnly: false });
  expect(await countClearable(db, "ana")).toMatchObject({ tudo: { ritmo: 0, biblia: 0, leituras: 0, lidos: 0, avaliacoes: 0, resenhas: 0 } });
  expect(await getStats(db, "ana")).toMatchObject({ points: 0, days: 0, books: 0 });
  expect(await lib.getShelf(db, "ana")).toHaveLength(3);
  expect(await count(schema.readYear)).toBe(1);
  expect(await getStats(db, "bia")).toMatchObject({ days: 1 });
});
