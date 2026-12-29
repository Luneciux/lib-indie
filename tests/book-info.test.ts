import { afterEach, expect, test, vi } from "vitest";
import { bookInfo, isPortuguese, plain } from "@/lib/book-info";
import { firstAuthor, isBookArticle, isWriterArticle, shorten, storyFrom, storyOf } from "@/lib/wiki";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const sinopse = "Uma família que não tem para onde ir atravessa o sertão com o pouco que restou, em busca de um lugar para viver.";
const volume = (title: string, authors: string[], extra = {}) => ({ volumeInfo: { title, authors, language: "pt-BR", ...extra } });

test("sinopse e páginas: só do mesmo livro, em português, com o ISBN na frente", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    const { host, searchParams } = new URL(url);
    if (host === "openlibrary.org") return Response.json({ docs: [] });
    if (host === "brasilapi.com.br") return new Response("", { status: 404 });
    if (searchParams.get("q")!.startsWith("isbn:")) return Response.json({ items: [volume("Vidas secas", ["Graciliano Ramos"], { pageCount: 176, publisher: "Record", publishedDate: "2019-05-01" })] });
    return Response.json({
      items: [
        volume("Vidas secas: guia de leitura", ["Fulano"], { description: `Guia. ${sinopse}`, pageCount: 40 }),
        volume("Vidas secas", ["Graciliano Ramos"], { description: "The family of a cowboy and the drought that follows them through the backlands of the country.", pageCount: 200 }),
        volume("Vidas secas", ["Graciliano Ramos"], { description: `<p>${sinopse}</p>`, pageCount: 155 }),
      ],
    });
  });
  const book = { title: "Vidas Secas", author: "Graciliano Ramos" };
  expect(await bookInfo({ ...book, isbn: "9788501114785" })).toEqual({
    pages: { count: 176, exact: true }, edition: "Record, 2019", synopsis: { text: sinopse, source: "Google Livros", url: null }, complete: true,
  });
  expect((await bookInfo(book)).pages).toEqual({ count: 200, exact: false });
  // Sem autor nem ISBN não dá para saber que livro é.
  expect(await bookInfo({ title: "Vidas Secas", author: "" })).toMatchObject({ pages: null, synopsis: null });
});

test("Google fora do ar: vale o Open Library, sem a marcação dele", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes("googleapis")) return new Response("", { status: 429 });
    if (url.includes("/works/")) return Response.json({ description: { value: `**Vidas secas**. ${sinopse} ([fonte][1])\r\n\r\n----------\r\nAlso contained in` } });
    return Response.json({ docs: [{ key: "/works/OL1W", title: "Vidas secas", author_name: ["Graciliano Ramos"], number_of_pages_median: 160 }] });
  });
  const found = await bookInfo({ title: "Vidas Secas", author: "Graciliano Ramos" });
  expect(found).toMatchObject({ pages: { count: 160, exact: false }, complete: false });
  expect(found.synopsis!.text).toBe(`Vidas secas. ${sinopse} fonte`);
  // Com o ISBN, a ficha brasileira diz a edição exata.
  vi.stubGlobal("fetch", async (url: string) => (url.includes("brasilapi") ? Response.json({ page_count: 176, synopsis: sinopse, publisher: "RECORD", year: 2019 }) : new Response("", { status: 503 })));
  expect(await bookInfo({ title: "Vidas Secas", author: "Graciliano Ramos", isbn: "9788501114785" })).toEqual({
    pages: { count: 176, exact: true }, edition: "Record, 2019", synopsis: { text: sinopse, source: "BrasilAPI", url: null }, complete: false,
  });
  vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
  await expect(bookInfo({ title: "Vidas Secas", author: "Graciliano Ramos" })).rejects.toThrow("respondeu");
});

test("artigo do livro, e não do filme nem de um xará", () => {
  const book = { title: "A Cabana", author: "William P. Young" };
  expect(isBookArticle({ title: "A Cabana", extract: "A Cabana (The Shack) é um livro do escritor canadense William P. Young." }, book)).toBe(true);
  expect(isBookArticle({ title: "A Cabana (2017)", extract: "The Shack é um filme baseado no romance homônimo de William P. Young." }, book)).toBe(false);
  expect(isBookArticle({ title: "A Cabana", extract: "A Cabana é um romance de Fulano de Tal." }, book)).toBe(false);
  expect(isWriterArticle({ title: "Paul Young", extract: "Paul Young é um cantor britânico." }, "Paul Young")).toBe(false);
  expect(isWriterArticle({ title: "Prêmio Machado de Assis", extract: "Prêmio dado a um escritor." }, "Machado de Assis")).toBe(false);
  expect(isWriterArticle({ title: "Machado de Assis", extract: "Joaquim Maria foi um escritor brasileiro." }, "Assis, Machado de")).toBe(true);
});

test("a história conta como o livro surgiu, sem o enredo", () => {
  const long = "Texto que conta alguma coisa com tamanho bastante para valer como uma parte do artigo inteiro.";
  const text = storyOf(`É um romance.\n\n\n== Enredo ==\nSPOILER ${long}\n== Contexto ==\n=== Antes ===\n${long}\n== Recepção ==\nSPOILER ${long}`);
  expect(text).toBe(`É um romance.\n\n${long}`);
});

test("Wikipédia ocupada: tenta mais uma vez", async () => {
  vi.useFakeTimers();
  let times = 0;
  vi.stubGlobal("fetch", async () => Response.json(times++ ? { query: { pages: [{ title: "Iracema", index: 1, extract: "Iracema é um romance de José de Alencar.", fullurl: "https://pt.wikipedia.org/wiki/Iracema" }] } } : { error: { code: "cirrussearch-too-busy-error" } }));
  const story = storyFrom({ title: "Iracema", author: "José de Alencar" });
  await vi.runAllTimersAsync();
  expect(await story).toMatchObject({ source: "Wikipédia", url: "https://pt.wikipedia.org/wiki/Iracema" });
});

test("textos: idioma, marcação, corte e autor invertido", () => {
  expect([isPortuguese(sinopse), isPortuguese("The story of a man and his dog with the sea.")]).toEqual([true, false]);
  expect(plain("Um<br>dois &amp; tr&#234;s")).toBe("Um\ndois & três");
  expect(shorten("Uma frase. Outra frase que não cabe", 20)).toBe("Uma frase.");
  expect([firstAuthor("Assis, Machado de"), firstAuthor("Neil Gaiman, Terry Pratchett")]).toEqual(["Machado de Assis", "Neil Gaiman"]);
});
