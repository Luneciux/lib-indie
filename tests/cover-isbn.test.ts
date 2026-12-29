import sharp from "sharp";
import { afterEach, expect, test, vi } from "vitest";
import { isRealIsbn } from "@/lib/book-search";
import { isbnByCover } from "@/lib/cover-isbn";

afterEach(() => vi.unstubAllGlobals());

const art = (body: string) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300">${body}</svg>`)).jpeg().toBuffer();
const sun = art('<rect width="200" height="300" fill="#c43"/><circle cx="100" cy="90" r="60" fill="#fc3"/><rect y="210" width="200" height="90" fill="#321"/>');
const sea = art('<rect width="200" height="300" fill="#eee"/><rect y="150" width="200" height="150" fill="#147"/><rect x="20" y="20" width="70" height="90" fill="#222"/>');
const google = (id: string, isbn: string, title = "Vidas secas") => ({
  volumeInfo: { title, authors: ["Graciliano Ramos"], language: "pt-BR", industryIdentifiers: [{ type: "ISBN_13", identifier: isbn }], imageLinks: { thumbnail: `http://books.google.com/books/content?id=${id}&img=1` } },
});
const [A, B] = ["9788501114785", "9786580309313"];
const book = { title: "Vidas Secas", author: "Graciliano Ramos" };

test("capa de catálogo leva ao registro dela", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/b/id/77.json")) return Response.json({ olid: "OL7M" });
    if (url.endsWith("/books/OL7M.json")) return Response.json({ isbn_10: ["6580309318"] });
    if (url.includes("/volumes/abc")) return Response.json(google("abc", A));
    return new Response("", { status: 500 });
  });
  expect(await isbnByCover({ ...book, coverUrl: "https://covers.openlibrary.org/b/id/77-L.jpg?default=false" }, null)).toBe(B);
  expect(await isbnByCover({ ...book, coverUrl: "https://books.google.com/books/content?id=abc&img=1" }, null)).toBe(A);
  expect(await isbnByCover({ ...book, coverUrl: `https://brasilapi.com.br/api/isbn/v1/${A}` }, null)).toBe(A);
});

test("foto: acha a edição com a mesma capa, e não chuta", async () => {
  const answer = (up = true) => async (url: string) => {
    if (url.includes("/volumes?")) return Response.json({ items: [google("mar", B), google("sol", A), google("outro", "9780306406157", "Outro livro")] });
    if (url.includes("id=sol")) return new Response(new Uint8Array(await sun));
    if (url.includes("id=mar")) return up ? new Response(new Uint8Array(await sea)) : new Response("", { status: 503 });
    if (url.includes("search.json")) return Response.json({ docs: [] });
    return new Response("", { status: 500 });
  };
  vi.stubGlobal("fetch", answer());
  const photo = `/capa/${crypto.randomUUID()}`;
  const mine = await sharp(await sun).extract({ left: 6, top: 8, width: 188, height: 284 }).linear([0.8, 0.75, 0.6], [25, 18, 8]).resize(700).jpeg().toBuffer();
  expect(await isbnByCover({ ...book, coverUrl: photo }, mine)).toBe(A);
  const other = await art('<rect width="200" height="300" fill="#183"/><path d="M0 300L200 0V300z" fill="#fff"/>');
  expect(await isbnByCover({ ...book, coverUrl: photo }, other)).toBeNull();
  // Lisa, ou que nem é imagem: não diz nada.
  expect(await isbnByCover({ ...book, coverUrl: photo }, await art('<rect width="200" height="300" fill="#183"/>'))).toBeNull();
  expect(await isbnByCover({ ...book, coverUrl: photo }, new Uint8Array([1, 2, 3]))).toBeNull();
  // Uma capa não chegou: não dá para dizer que nenhuma é igual.
  vi.stubGlobal("fetch", answer(false));
  await expect(isbnByCover({ ...book, coverUrl: photo }, other)).rejects.toThrow("responderam");
});

test("ISBN digitado errado não passa", () => {
  expect([A, "6580309318", "9788501114786", "6580309319", "1234567890123"].map(isRealIsbn)).toEqual([true, true, false, false, false]);
});
