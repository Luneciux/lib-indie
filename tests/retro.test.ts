import { PGlite } from "@electric-sql/pglite";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import * as reads from "@/lib/reading";
import { booksIn, firstPeriod, periodName, periodsOf, summarize, type RetroBook } from "@/lib/retro";
import { getRetroBooks, getRetroCard } from "@/lib/retro-books";

const book = (title: string, months: string[], more: Partial<RetroBook> = {}): RetroBook => ({
  id: title, title, author: "", coverUrl: null, genre: "", score: null, months, hidden: false, ...more,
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
    { userId: "ana", bookId: copy!.id, finishedAt: new Date("2026-05-10T12:00:00Z") },
    { userId: "ana", bookId: secret!.id, finishedAt: at },
    { userId: "bia", bookId: open!.id, finishedAt: at },
  ]);
  await db.update(schema.book).set({ privacy: "escondido" }).where(and(eq(schema.book.id, secret!.id)));
  await reads.startReading(db, "ana", open!.id);
  await reads.saveReview(db, "ana", rated!.id, { answers: { geral: 5 }, comment: "" });

  const books = await getRetroBooks(db, "ana");
  // O cartão do início nunca mostra livro escondido.
  expect((await getRetroCard(db, "bia"))).toBeNull();
  await db.update(schema.book).set({ coverUrl: "/capa/1" });
  const card = await getRetroCard(db, "ana");
  expect(card!.books.map((b) => b.title)).not.toContain("Diário");
  expect(card!.books.length).toBeGreaterThan(0);

  expect(books.map((b) => b.title).sort()).toEqual(["Diário", "Duna", "Vidas Secas"]);
  expect(books.find((b) => b.title === "Duna")!.months.sort()).toEqual(["2025-12", "2026-05"]);
  expect(books.find((b) => b.title === "Diário")!.hidden).toBe(true);
  expect(books.find((b) => b.title === "Vidas Secas")).toMatchObject({ score: 100, hidden: false });
});
