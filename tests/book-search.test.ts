import { afterEach, expect, test, vi } from "vitest";
import { asIsbn, searchBooks } from "@/lib/book-search";

afterEach(() => vi.unstubAllGlobals());

const stub = (answers: Record<string, () => Response>) =>
  vi.stubGlobal("fetch", async (url: string) => answers[new URL(url).host]!());

test("reconhece ISBN", () => {
  expect(asIsbn("978-85-359-0277-7")).toBe("9788535902777");
  expect(asIsbn("Dom Casmurro")).toBeNull();
});

test("usa o Google quando o Open Library falha, com capa em https", async () => {
  stub({
    "openlibrary.org": () => new Response("", { status: 503 }),
    "www.googleapis.com": () =>
      Response.json({
        items: [{ volumeInfo: { title: "Vidas Secas", authors: ["Graciliano Ramos"], imageLinks: { thumbnail: "http://books.google.com/x" } } }],
      }),
  });
  expect(await searchBooks("vidas secas")).toEqual([
    { title: "Vidas Secas", author: "Graciliano Ramos", isbn: null, coverUrl: "https://books.google.com/x" },
  ]);
});

test("sem resultado é lista vazia; os dois fora do ar é erro", async () => {
  stub({
    "openlibrary.org": () => Response.json({ docs: [] }),
    "www.googleapis.com": () => new Response("", { status: 429 }),
  });
  expect(await searchBooks("zzz")).toEqual([]);
  stub({
    "openlibrary.org": () => new Response("", { status: 503 }),
    "www.googleapis.com": () => new Response("", { status: 429 }),
  });
  await expect(searchBooks("zzz")).rejects.toThrow("Nenhum catálogo");
});
