import { afterEach, expect, test, vi } from "vitest";
import { nextReads, stores, toBuy } from "@/lib/suggestions";

const item = (title: string, author = "", extra = {}) => ({
  id: title, title, author, coverUrl: null, genre: "", themes: [] as string[], withWhom: null as string | null, score: null as number | null, addedAt: 0, ...extra,
});
afterEach(() => vi.unstubAllGlobals());

test("para ler: em casa, ainda não lido, e parecido com o que gostei", () => {
  const items = [
    item("Vidas Secas", "Graciliano Ramos", { genre: "Romance" }),
    item("São Bernardo", "Graciliano Ramos", { genre: "Romance" }),
    item("Capitães da Areia", "Jorge Amado", { genre: "Romance", score: 90 }),
    item("Emprestado", "Graciliano Ramos", { withWhom: "Zé" }),
    item("Chato", "Fulano", { genre: "Poesia" }),
    item("Outro poema", "Beltrano", { genre: "Poesia", addedAt: 5 }),
  ];
  const next = nextReads(items, [{ bookId: "Vidas Secas", score: 95 }, { bookId: "Chato", score: 20 }]);
  expect(next.map((b) => [b.title, b.why])).toEqual([
    ["São Bernardo", "Do mesmo autor de Vidas Secas"],
    ["Capitães da Areia", "Nota 9 na família"],
    ["Outro poema", "Esperando você na estante"],
  ]);
});

const doc = (title: string, author: string, language = "por") => ({
  title: `${title} (original)`, author_name: [author], cover_i: 1, subject: ["Fiction"], editions: { docs: [{ title, cover_i: 2, language: [language] }] },
});

test("para comprar: mistura autor e gênero, sem o que já temos nem o que não saiu em português", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    const q = new URL(url).searchParams.get("q")!;
    if (q.startsWith("author:")) return Response.json({ docs: [doc("Vidas Secas", "Graciliano Ramos"), doc("Angústia", "Graciliano Ramos"), doc("Barren Lives", "Graciliano Ramos", "eng"), doc("De outro", "Outra Pessoa")] });
    return Response.json({ docs: [doc("Angústia", "Graciliano Ramos"), { ...doc("Sapiens", "Yuval Noah Harari"), subject: ["World history", "Civilization"] }, doc("1984", "George Orwell")] });
  });
  const items = [item("Vidas secas", "Graciliano Ramos", { genre: "Romance" })];
  const books = await toBuy(items, [], 0);
  expect(books.map((b) => b.title)).toEqual(["Angústia", "1984"]);
  expect(books[0]!.why).toBe("De Graciliano Ramos, que você tem");
  vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
  await expect(toBuy(items, [], 0)).rejects.toThrow("não respondeu");
  expect(await toBuy([], [], 0)).toEqual([]);
});

test("links das lojas", () => {
  expect(stores({ title: "É Assim que Acaba", author: "Colleen Hoover" }).map((s) => new URL(s.url).host)).toEqual([
    "www.amazon.com.br", "www.estantevirtual.com.br", "lista.mercadolivre.com.br",
  ]);
});
