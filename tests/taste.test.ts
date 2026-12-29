import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { readerType } from "@/lib/reader-type";
import { nextReads, toBuy } from "@/lib/suggestions";
import { setBibleBooks } from "@/lib/bible-reads";
import { cleanThemes, GENRES } from "@/lib/genres";
import { LOVED } from "@/lib/loved-books";
import { getTaste, saveLoved, saveTaste, setChristian, showsBible } from "@/lib/taste";

const none = { genres: [], themes: [], authors: "", pace: "", size: "", habit: "", loved: [], christian: null };
const item = (title: string, author: string, extra = {}) => ({
  id: title, title, author, coverUrl: null, genre: "", themes: [] as string[], withWhom: null, score: null, addedAt: 0, ...extra,
});
afterEach(() => vi.unstubAllGlobals());

test("toda conta passa pelas perguntas uma vez: pular também conta, e só valem respostas conhecidas", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "Ana", email: "ana@example.com" });
  expect(await getTaste(db, "ana")).toBeNull();
  await saveTaste(db, "ana", none);
  expect(await getTaste(db, "ana")).toEqual({ ...none, authors: [] });
  await saveTaste(db, "ana", { genres: ["Romance", "Outros", "Inventado"], themes: ["Amor", "X"], authors: "Tolkien, tolkien,  Clarice  Lispector,", pace: "sempre", size: "enorme", habit: "um", loved: ["dom-casmurro", "inventado"], christian: true });
  expect(await getTaste(db, "ana")).toEqual({ genres: ["Romance"], themes: ["Amor"], authors: ["Tolkien", "Clarice Lispector"], pace: "sempre", size: "", habit: "um", loved: ["dom-casmurro"], christian: true });
  // Refazer e pular a parte da fé não apaga a resposta.
  await saveTaste(db, "ana", none);
  expect((await getTaste(db, "ana"))?.christian).toBe(true);
});

test("quem já tinha respondido escolhe os livros sem perder o resto", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "Ana", email: "ana@example.com" });
  await db.insert(schema.readerProfile).values({ userId: "ana", genres: ["Terror"], authors: ["Tolkien"], pace: "sempre" });
  expect(await getTaste(db, "ana")).toMatchObject({ loved: null, christian: null });
  await saveLoved(db, "ana", ["dom-casmurro", "inventado"]);
  const after = await getTaste(db, "ana");
  expect(after).toMatchObject({ authors: ["Tolkien"], pace: "sempre", loved: ["dom-casmurro"], christian: null });
  expect(after!.genres.sort()).toEqual(["Romance", "Terror"]);
  await saveLoved(db, "ana", []);
  expect(await getTaste(db, "ana")).toMatchObject({ loved: [], pace: "sempre" });
});

test("a leitura bíblica aparece para quem marcou, e continua para quem já usava", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  expect(await showsBible(db, "ana")).toBe(false);
  await setChristian(db, "ana", true);
  expect(await showsBible(db, "ana")).toBe(true);
  await setBibleBooks(db, "bia", ["rt"], []);
  expect(await showsBible(db, "bia")).toBe(true);
  await setChristian(db, "bia", false);
  expect(await showsBible(db, "bia")).toBe(false);
  expect(await db.select().from(schema.bibleRead)).not.toHaveLength(0);
});

test("a lista de livros amados só usa gêneros e temas do app, sem id repetido", () => {
  expect(new Set(LOVED.map((b) => b.id)).size).toBe(LOVED.length);
  for (const b of LOVED) {
    expect(GENRES).toContain(b.genre);
    expect(cleanThemes(b.themes)).toHaveLength(b.themes.length);
  }
});

test("tipo de leitor", () => {
  expect(readerType(["Fantasia", "Quadrinhos", "Romance"], "").name).toBe("Viajante de mundos");
  expect(readerType(["Terror", "História"], "").name).toBe("Detetive de poltrona");
  expect(readerType(["Terror", "História", "Romance", "Negócios"], "").name).toBe("Gosto sem fronteira");
  expect(readerType([], "fases")).toMatchObject({ name: "Página em branco" });
});

const taste = { genres: ["Poesia"], themes: ["Guerra"], authors: ["Cecília Meireles"], pace: "", size: "", habit: "", loved: null, christian: null };

test("o que a pessoa contou muda a ordem do que ler", () => {
  const items = [item("A", "Um Fulano", { genre: "Terror", addedAt: 9 }), item("B", "Dois Beltrano", { genre: "Poesia" }), item("C", "Cecília Meireles"), item("D", "Três Sicrano", { themes: ["Guerra"] })];
  const next = nextReads(items, [], taste);
  expect(next[0]).toMatchObject({ title: "C", why: "De Cecília Meireles, que você ama" });
  expect(next[1]).toMatchObject({ title: "B", why: "Poesia, que você gosta de ler" });
});

test("com a estante vazia, já dá para sugerir o que comprar", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    const author = new URL(url).searchParams.get("q")!.startsWith("author:");
    const title = author ? "Viagem" : "Poemas";
    return Response.json({ docs: [{ title, author_name: [author ? "Cecília Meireles" : "Outra"], cover_i: 1, editions: { docs: [{ title, cover_i: 2, language: ["por"] }] } }] });
  });
  const { books } = await toBuy([], [], 0, 0, taste);
  expect(books.map((b) => b.why).sort()).toEqual(["De Cecília Meireles, que você ama", "Poesia, que você gosta de ler"]);
});

test("os livros que ama puxam o mesmo autor, e não voltam como sugestão", async () => {
  const loved = { ...taste, genres: [], themes: [], authors: [], loved: ["dom-casmurro"] };
  expect(nextReads([item("A", "Um Fulano", { addedAt: 9 }), item("Quincas Borba", "Machado de Assis")], [], loved)[0]).toMatchObject({ title: "Quincas Borba", why: "Do mesmo autor de Dom Casmurro" });
  vi.stubGlobal("fetch", async () =>
    Response.json({ docs: ["Dom Casmurro", "Helena"].map((title, i) => ({ title, author_name: ["Machado de Assis"], cover_i: i + 1, editions: { docs: [{ title, cover_i: i + 1, language: ["por"] }] } })) }),
  );
  const { books } = await toBuy([], [], 0, 0, loved);
  expect(books.map((b) => b.title)).toEqual(["Helena"]);
});
