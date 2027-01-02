import { PGlite } from "@electric-sql/pglite";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import * as reads from "@/lib/reading";
import { booksIn, bubbles, finishedByMonth, firstPeriod, longestRun, monthsOf, periodName, periodsOf, summarize, type RetroBook } from "@/lib/retro";
import { pickBadges, slidesOf } from "@/lib/retro-slides";
import { videoLength } from "@/lib/retro-video";
import { getHomeBooks, getRetroBooks, getYearShelf, pickMemory, saveYear } from "@/lib/retro-books";

const book = (title: string, months: string[], more: Partial<RetroBook> = {}): RetroBook => ({
  id: title, title, author: "", coverUrl: null, genre: "", themes: [], pages: null, score: null, months, dated: months.filter((m) => m.length === 7), hidden: false, ...more,
});

test("períodos: anos, o mês de agora e tudo; em janeiro abre no ano que acabou", () => {
  const books = [book("A", ["2025-03", "2026-12"]), book("B", ["2026-01"])];
  expect(periodsOf(books, "2026-12")).toEqual(["2026", "2025", "2026-12", "tudo"]);
  expect(periodsOf([book("B", ["2026-01"])], "2026-12")).toEqual(["2026"]);
  expect(firstPeriod(["2027", "2026", "tudo"], "2027-01")).toBe("2026");
  expect(firstPeriod(["2027", "2026", "tudo"], "2027-02")).toBe("2027");
  expect(firstPeriod(["2025"], "2026-12")).toBe("2025");
  expect(booksIn(books, "2026").map((b) => b.title)).toEqual(["B", "A"]);
  expect(booksIn(books, "2025").map((b) => b.title)).toEqual(["A"]);
  expect(periodName("2026-03")).toEqual({ label: "Março", lines: ["Meu", "março", "em livros"] });
});

test("resumo: autor em destaque só sem empate, e as notas em ordem", () => {
  const books = [
    book("A", [], { author: "Machado de Assis", score: 70, genre: "Romance" }),
    book("B", [], { author: "machado de assis", score: 95, genre: "Romance" }),
    book("C", [], { author: "Clarice Lispector", genre: "Contos e crônicas" }),
  ];
  const s = summarize(books);
  expect(s.topAuthor).toMatchObject({ name: "Machado de Assis", n: 2 });
  expect(s.ranked.map((b) => b.title)).toEqual(["B", "A"]);
  expect(s.genres[0]).toEqual({ name: "Romance", n: 2 });
  expect(summarize([...books, book("D", [], { author: "Clarice Lispector" })]).topAuthor).toBeNull();
});

test("livros lidos: uma vez por obra, no mês de São Paulo, sem o que ainda leio", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  const [duna, copy, open, rated, secret] = await lib.addBooks(db, "ana", ["Duna", "Duna", "Iracema", "Vidas Secas", "Diário"].map((title) => ({ title, another: true })));
  // Uma da manhã de 1º de janeiro em UTC ainda é 31 de dezembro em São Paulo.
  const at = new Date("2026-01-01T01:00:00Z");
  await db.insert(schema.reading).values([
    { userId: "ana", bookId: duna!.id, startedAt: at, finishedAt: at },
    { userId: "ana", bookId: copy!.id, startedAt: new Date("2026-05-01T12:00:00Z"), finishedAt: new Date("2026-05-10T12:00:00Z") },
    { userId: "ana", bookId: secret!.id, finishedAt: at },
    { userId: "bia", bookId: open!.id, finishedAt: at },
  ]);
  await db.update(schema.book).set({ privacy: "escondido" }).where(and(eq(schema.book.id, secret!.id)));
  await reads.startReading(db, "ana", open!.id);
  await reads.saveReview(db, "ana", rated!.id, { answers: { geral: 5 }, comment: "" });

  const books = await getRetroBooks(db, "ana");
  // O cartão do início nunca mostra livro escondido.
  expect((await getHomeBooks(db, "bia"))).toEqual({ retro: null, pile: null, memory: null });
  await db.update(schema.book).set({ coverUrl: "/capa/1" });
  const { retro: card } = await getHomeBooks(db, "ana");
  expect(card!.books.map((b) => b.title)).not.toContain("Diário");
  expect(card!.books.length).toBeGreaterThan(0);

  expect(books.map((b) => b.title).sort()).toEqual(["Diário", "Duna", "Vidas Secas"]);
  expect(books.find((b) => b.title === "Duna")!.months.sort()).toEqual(["2025-12", "2026-05"]);
  // Marcado de uma vez não diz em que mês terminei.
  expect(books.find((b) => b.title === "Duna")!.dated).toEqual(["2026-05"]);
  expect(books.find((b) => b.title === "Diário")!.hidden).toBe(true);
  expect(books.find((b) => b.title === "Vidas Secas")).toMatchObject({ score: 100, hidden: false });
});

test("o que a pessoa disse do ano vale mais que a data da marcação", () => {
  const marked = [{ month: "2026-12", marked: true }];
  expect(monthsOf(marked, [])).toEqual(["2026-12"]);
  // Marcado de uma vez e dito que é do ano: conta no ano, sem inventar o mês.
  expect(monthsOf(marked, [{ year: 2026, wasRead: true }])).toEqual(["2026"]);
  expect(monthsOf(marked, [{ year: 2025, wasRead: true }])).toEqual(["2025"]);
  expect(monthsOf(marked, [{ year: 2026, wasRead: false }])).toEqual([""]);
  expect(monthsOf([{ month: "2026-05", marked: false }], [{ year: 2026, wasRead: true }])).toEqual(["2026-05"]);
  const old = [book("Antigo", [""])];
  expect(periodsOf(old, "2026-12")).toEqual(["tudo"]);
  expect(booksIn(old, "tudo")).toHaveLength(1);
  expect(booksIn(old, "2026")).toHaveLength(0);
});

test("escolher os do ano: marca os novos, tira os outros, e quem está lendo continua lendo", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  const [old, fresh, open, untouched] = await lib.addBooks(db, "ana", ["Antigo", "Novo", "Lendo", "Intocado"].map((title) => ({ title })));
  const [hers] = await lib.addBooks(db, "bia", [{ title: "Da Bia" }]);
  await reads.setRead(db, "ana", [old!.id], []);
  await reads.startReading(db, "ana", open!.id);
  const year = new Date().getFullYear();
  const shelf = await getYearShelf(db, "ana", year);
  expect(shelf.map((b) => b.title).sort()).toEqual(["Antigo", "Intocado", "Novo"]);
  expect(shelf.find((b) => b.title === "Antigo")).toMatchObject({ unsure: true, inYear: false });

  await saveYear(db, "ana", year, [fresh!.id, open!.id, hers!.id]);
  const after = await getRetroBooks(db, "ana");
  expect(after.map((b) => [b.title, b.months]).sort()).toEqual([["Antigo", [""]], ["Novo", [String(year)]]]);
  expect((await getYearShelf(db, "ana", year)).filter((b) => b.unsure)).toEqual([]);
  expect((await reads.getReadingNow(db, "ana")).map((r) => r.bookId)).toEqual([open!.id]);
  expect(await getRetroBooks(db, "bia")).toEqual([]);

  // Trocar de ideia troca a resposta, e desmarcar a leitura apaga tudo.
  await saveYear(db, "ana", year, [old!.id]);
  expect(booksIn(await getRetroBooks(db, "ana"), String(year)).map((b) => b.title)).toEqual(["Antigo"]);
  await reads.setRead(db, "ana", [], [old!.id]);
  expect((await db.select().from(schema.readYear)).map((r) => r.bookId)).toEqual([fresh!.id]);
  await expect(saveYear(db, "ana", 1999, [])).rejects.toThrow("Ano inválido.");
  expect(untouched).toBeDefined();
});

test("lembrança: um ano atrás, depois um ano que passou, depois nota alta", () => {
  const [exact, past, loved, dull] = [book("A", ["2025-12"]), book("B", ["2024"]), book("C", ["2026-03"], { score: 92 }), book("D", ["2026-04"], { score: 60 })];
  expect(pickMemory([dull, loved, past, exact], "2026-12-31")).toMatchObject({ book: { title: "A" }, top: "Há um ano" });
  expect(pickMemory([dull, loved, past], "2026-12-31")).toMatchObject({ book: { title: "B" }, text: "Você leu em 2024" });
  expect(pickMemory([dull, loved], "2026-12-31")).toMatchObject({ book: { title: "C" }, text: "Você deu nota 9,2" });
  expect(pickMemory([dull], "2026-12-31")).toBeNull();
});

const badge = (id: string, level: number) => ({ id, name: id, icon: "", tone: "sky", level });
const none = { shown: [], count: 0, level: 1 };

test("partes: cada uma só aparece quando há o que contar, e o vídeo cabe em um story", () => {
  const keys = (books: RetroBook[], more = {}) =>
    slidesOf({ summary: summarize(books), period: "2026", name: "Ana", pages: null, sizes: {}, days: [], badges: none, today: "2027-01-02", ...more }).map((s) => s.key);
  expect(keys([book("A", ["2026"])])).toEqual(["abertura", "numero", "resumo"]);
  const many = ["Fantasia", "Romance", "Terror", "Fantasia"].map((genre, i) =>
    book(`L${i}`, [`2026-0${i + 1}`], { genre, author: genre, themes: ["Amor", "Magia", "Guerra"], score: 80 }),
  );
  const sizes = Object.fromEntries(many.map((b) => [b.id, 300]));
  const days = [1, 2, 3, 5, 6].map((d) => ({ day: `2026-03-0${d}`, minutes: 30, pages: 0, chapters: 0, goalMet: false }));
  const all = ["abertura", "numero", "pilha", "dias", "meses", "favorito", "ranking", "generos", "temas", "leitor", "autor", "badges", "cupom", "resumo"];
  expect(keys(many, { sizes, days, badges: { shown: [badge("a", 1)], count: 1, level: 2 } })).toEqual(all);
  expect(videoLength(all.length)).toBeLessThan(60_000);
  // Dias de outro ano não contam neste.
  expect(keys(many, { days: days.map((d) => ({ ...d, day: d.day.replace("2026", "2025") })) })).not.toContain("dias");
});

test("badges: metade das que crescem e metade das feitas, e uma completa o que falta na outra", () => {
  const growing = Array.from({ length: 20 }, (_, i) => badge(`g${i}`, i % 4));
  const todos = [badge("t1", 1), badge("t2", 0), badge("t3", 2)];
  const picked = pickBadges(growing, todos);
  expect(picked).toHaveLength(12);
  expect(picked.map((b) => b.id)).toEqual(expect.arrayContaining(["t1", "t3"]));
  expect(picked.some((b) => b.level === 0)).toBe(false);
  expect(pickBadges([], todos).map((b) => b.id)).toEqual(["t3", "t1"]);
});

test("meses, sequência e círculos", () => {
  const { columns, undated } = finishedByMonth([book("A", ["2026-02"]), book("B", ["2026-02", "2025-01"]), book("C", ["2026"])], "2026");
  expect(columns.map((c) => c.length)).toEqual([0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  expect(undated).toBe(1);
  expect(longestRun(["2026-02-27", "2026-03-01", "2026-02-28", "2026-03-04", "2026-03-04"])).toBe(3);
  expect(longestRun([])).toBe(0);
  const placed = bubbles([9, 7, 4, 4, 2, 1, 1, 1].map((n) => ({ name: String(n), n })), 900, 1100);
  placed.forEach((a, i) => {
    expect(a.x - a.r).toBeGreaterThanOrEqual(-0.01);
    expect(a.x + a.r).toBeLessThanOrEqual(900.01);
    expect(a.y + a.r).toBeLessThanOrEqual(1100.01);
    for (const b of placed.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
  });
});
