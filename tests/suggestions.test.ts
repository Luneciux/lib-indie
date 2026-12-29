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
    ["Outro poema", "Poesia, que a família tem bastante"],
  ]);
});

test("para ler: o gosto da família conta, e um autor só não toma a fileira", () => {
  const items = [
    item("Nárnia", "C. S. Lewis", { score: 90, genre: "Fantasia" }),
    ...["Milagres", "O problema da dor", "Cartas"].map((t) => item(t, "C. S. Lewis")),
    item("O hobbit", "J. R. R. Tolkien", { genre: "Fantasia" }),
    item("Ruim", "Fulano de Tal", { score: 20, genre: "Fantasia" }),
    item("Iracema", "José de Alencar"),
    item("Caim", "José Saramago", { addedAt: 1 }),
  ];
  // Quem já leu Nárnia sem dar nota segue a da família.
  const next = nextReads(items, [{ bookId: "Nárnia", score: null }]);
  expect(next[0]!.why).toBe("Do mesmo autor de Nárnia");
  expect(next.findIndex((b) => b.title === "O hobbit")).toBeLessThan(3);
  expect(next.at(-1)!.title).toBe("Ruim");
  // Xará não é o mesmo autor.
  expect(next.find((b) => b.title === "Caim")!.why).toBe("Esperando você na estante");
});

test("para comprar: cada página traz livros novos até acabar", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    const q = new URL(url).searchParams.get("q")!;
    const name = q.match(/"(.+?)"/)![1]!;
    return Response.json({ docs: Array.from({ length: q.startsWith("author:") ? 9 : 25 }, (_, i) => doc(`${name} volume ${i + 10}`, q.startsWith("author:") ? name : `Pessoa ${i}`)) });
  });
  const items = Array.from({ length: 7 }, (_, i) => item(`Livro ${i}`, `Nome${i} Sobrenome${i}`, { genre: ["Poesia", "Fantasia", "História"][i % 3] }));
  const titles: string[] = [];
  let page = 0;
  for (let more = true; more && page < 20; page++) {
    const found = await toBuy(items, [], page, 0);
    expect(found.books.length).toBeGreaterThan(0);
    titles.push(...found.books.map((b) => b.title));
    more = found.more;
  }
  // 7 autores com 6 cada, e 3 gêneros com 25.
  expect(titles).toHaveLength(7 * 6 + 3 * 25);
  expect(new Set(titles).size).toBe(titles.length);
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
  const { books } = await toBuy(items, [], 0, 0);
  expect(books.map((b) => b.title)).toEqual(["Angústia", "1984"]);
  expect(books[0]!.why).toBe("Do mesmo autor de Vidas secas");
  vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
  await expect(toBuy(items, [], 0, 0)).rejects.toThrow("não respondeu");
  expect(await toBuy([], [], 0, 0)).toEqual({ books: [], more: false });
});

test("links das lojas", () => {
  expect(stores({ title: "É Assim que Acaba", author: "Colleen Hoover" }).map((s) => new URL(s.url).host)).toEqual([
    "www.amazon.com.br", "www.estantevirtual.com.br", "lista.mercadolivre.com.br",
  ]);
});
