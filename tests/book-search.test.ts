import { afterEach, expect, test, vi } from "vitest";
import { asIsbn, coverOfIsbn, coverOptions, coversByIsbn, fromOpenLibrary, isbn13, lookUp, sameBook, searchBooks } from "@/lib/book-search";
import { classify } from "@/lib/genres";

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

const cover = (id: number) => `https://covers.openlibrary.org/b/id/${id}-L.jpg?default=false`;

test("prefere título e capa da edição em português", () => {
  const doc = { title: "It Ends with Us", author_name: ["Colleen Hoover", "Outra"], cover_i: 1 };
  expect(fromOpenLibrary([{ ...doc, editions: { docs: [{ title: "É assim que acaba", cover_i: 2 }] } }], null)).toEqual([
    { title: "É assim que acaba", author: "Colleen Hoover", isbn: null, coverUrl: cover(2) },
  ]);
  expect(fromOpenLibrary([doc], null)[0]).toMatchObject({ title: "It Ends with Us", coverUrl: cover(1) });
});

test("mesmo livro: aceita subtítulo e nome abreviado, recusa outro autor", () => {
  const b = (title: string, author = "") => ({ title, author });
  expect(sameBook(b("Sapiens", "Harari"), b("Sapiens: uma breve história", "Yuval Noah Harari"))).toBe(true);
  expect(sameBook(b("Sapiens", "Harari"), b("Sapiens", "Outra Pessoa"))).toBe(false);
  expect(sameBook(b("It"), b("Itaca"))).toBe(false);
});

test("capa automática não aceita livro diferente; opções vêm com as edições em português antes", async () => {
  const docs = [
    { key: "/works/X", title: "Outro Livro", author_name: ["Jorge Amado"], cover_i: 9 },
    { key: "/works/Y", title: "Capitães da Areia", author_name: ["Jorge Amado"], cover_i: 1, subject: ["Brazilian fiction", "Orphans"] },
  ];
  const entries = [
    { covers: [3], languages: [{ key: "/languages/eng" }] },
    { covers: [-1] },
    { covers: [2], languages: [{ key: "/languages/por" }] },
  ];
  vi.stubGlobal("fetch", async (url: string) => Response.json(url.includes("/works/Y/") ? { entries } : { docs }));
  const wanted = { title: "Capitães da Areia", author: "Jorge Amado" };
  expect(await lookUp(wanted)).toEqual({ coverUrl: cover(2), genre: "Romance", themes: ["Infância e escola", "Brasil"] });
  expect(await lookUp({ title: "Gabriela", author: "Jorge Amado" })).toEqual({ coverUrl: null, genre: "", themes: [] });
  expect(await coverOptions(wanted)).toEqual([cover(2), cover(1), cover(3)]);
});

test("gênero sai dos assuntos do catálogo", () => {
  const genre = (...subjects: string[]) => classify(subjects).genre;
  expect(genre("Fantasy", "Wizards", "Fiction")).toBe("Fantasia");
  expect(genre("Personal Finance", "Investments")).toBe("Negócios");
  expect(genre("Poverty", "Autobiography", "Biography")).toBe("Biografia e memórias");
  expect(genre("Magic realism (Literature)", "Fiction")).not.toBe("");
  expect(classify([])).toEqual({ genre: "", themes: [] });
});

test("BrasilAPI completa o livro e a capa pelo ISBN", async () => {
  expect(isbn13("8522002657")).toBe("9788522002658");
  const token = "https://brasilapi.com.br/api/isbn/v1/9786500000009";
  const record = { title: "CAFÉ COM DEUS PAI", authors: ["ROSTIROLA, JUNIOR"], cover_url: "http://img.example.com/a.jpg" };
  stub({
    "openlibrary.org": () => Response.json({ docs: [] }),
    "brasilapi.com.br": () => Response.json(record),
    "www.googleapis.com": () => new Response("", { status: 429 }),
  });
  expect(await searchBooks("9786500000009")).toEqual([
    { title: "Café Com Deus Pai", author: "Junior Rostirola", isbn: "9786500000009", coverUrl: token },
  ]);
  expect(await coversByIsbn("9786500000009")).toEqual([token]);
  expect(await coverOfIsbn("9786500000009")).toBe("https://img.example.com/a.jpg");
  record.cover_url = "https://127.0.0.1/a.jpg";
  expect(await coverOfIsbn("9786500000009")).toBeNull();
});

test("artigo no começo não atrapalha, e tradução usa a capa da edição em português", async () => {
  expect(sameBook({ title: "O Auto da Compadecida", author: "Ariano Suassuna" }, { title: "Auto da compadecida", author: "Ariano Suassuna" })).toBe(true);
  const docs = [{ key: "/works/M", title: "The Midnight Library", author_name: ["Matt Haig"], cover_i: 1 }];
  const entries = [{ covers: [1] }, { covers: [7], languages: [{ key: "/languages/por" }] }];
  vi.stubGlobal("fetch", async (url: string) => Response.json(url.includes("/works/M/") ? { entries } : { docs }));
  const wanted = { title: "A Biblioteca da Meia-Noite", author: "Matt Haig" };
  expect((await lookUp(wanted)).coverUrl).toBe(cover(7));
  expect(await coverOptions(wanted)).toEqual([cover(7), cover(1)]);
  expect((await lookUp({ ...wanted, author: "" })).coverUrl).toBeNull();
});

test("capa em outra língua só entra quando não há em português", async () => {
  const docs = [{ key: "/works/S", title: "Sapiens", author_name: ["Yuval Noah Harari"], cover_i: 1 }];
  const volume = (language: string) => ({
    volumeInfo: { title: "Sapiens", language, authors: ["Yuval Noah Harari"], imageLinks: { thumbnail: `https://books.google.com/${language}` } },
  });
  const answer = (items: unknown[]) =>
    vi.stubGlobal("fetch", async (url: string) =>
      Response.json(url.includes("googleapis") ? { items } : url.includes("/works/") ? { entries: [] } : { docs }),
    );
  const wanted = { title: "Sapiens", author: "Yuval Noah Harari" };
  answer([volume("en"), volume("pt-BR")]);
  expect((await lookUp(wanted)).coverUrl).toBe("https://books.google.com/pt-BR");
  expect((await coverOptions(wanted))[0]).toBe("https://books.google.com/pt-BR");
  answer([volume("en")]);
  expect((await lookUp(wanted)).coverUrl).toBe("https://books.google.com/en");
  answer([]);
  expect((await lookUp(wanted)).coverUrl).toBe(cover(1));
});

test("ISBN que o Google conhece sem imagem é procurado nos outros catálogos", async () => {
  const volumeInfo = { title: "Anatomia de um luto", language: "pt-BR", authors: ["C. S. Lewis"], industryIdentifiers: [{ type: "ISBN_13", identifier: "9786500000009" }] };
  stub({
    "openlibrary.org": () => Response.json({ docs: [] }),
    "brasilapi.com.br": () => Response.json({ title: "ANATOMIA DE UM LUTO", authors: ["LEWIS, C. S."], cover_url: "https://img.example.com/a.jpg" }),
    "www.googleapis.com": () => Response.json({ items: [{ volumeInfo }] }),
  });
  const wanted = { title: "A Anatomia de um Luto", author: "C. S. Lewis" };
  const token = "https://brasilapi.com.br/api/isbn/v1/9786500000009";
  expect((await lookUp(wanted)).coverUrl).toBe(token);
  expect(await coverOptions(wanted)).toEqual([token]);
});
