import { expect, test } from "vitest";
import { isTrailBook, TRAILS, trailPages } from "@/lib/knowledge-trails";

test("cada trilha tem etapas com livros, sem repetir", () => {
  for (const t of TRAILS) {
    const books = t.stages.flatMap((s) => s.books);
    expect(t.stages.every((s) => s.books.length > 0)).toBe(true);
    expect(new Set(books.map((b) => b.isbn)).size).toBe(books.length);
    expect(books.every((b) => /^97[89]\d{10}$/.test(b.isbn) && b.pages > 0 && b.why)).toBe(true);
  }
});

test("reconhece o livro com subtítulo, e não o de outro autor", () => {
  const clean = { title: "Código Limpo", author: "Robert C. Martin" };
  expect(isTrailBook({ title: "Código limpo: habilidades práticas do Agile Software", author: "Robert Cecil Martin" }, clean)).toBe(true);
  expect(isTrailBook({ title: "Código Limpo em Python", author: "Mariano Anaya" }, clean)).toBe(false);
  expect(isTrailBook({ title: "Código Limpo em Python", author: "" }, clean)).toBe(false);
  expect(trailPages(clean)).toBe(456);
});
