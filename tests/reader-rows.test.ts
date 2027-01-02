import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getMarks, setMark, type Mark } from "@/lib/book-taste";
import { moreLike, readerRows, startCovers, type RowsInput } from "@/lib/reader-rows";
import { nextReads, toBuy } from "@/lib/suggestions";

const item = (title: string, author: string, extra = {}) => ({
  id: title, title, author, coverUrl: null, genre: "", themes: [] as string[], withWhom: null, score: null, addedAt: 0, isMine: false, houseId: null as string | null, ...extra,
});
const taste = { genres: [], themes: [], authors: [], pace: "", size: "", habit: "", loved: null, picks: null, christian: null };
const mark = (title: string, author: string, more: boolean, genre = ""): Mark => ({ key: title, title, author, genre, more });
const input = (extra: Partial<RowsInput> = {}): RowsInput => ({ items: [], reads: [], taste: null, marks: [], wishes: [], houseId: null, ...extra });
const titles = (rows: ReturnType<typeof readerRows>) => rows.flatMap((r) => r.books.map((b) => b.title));
afterEach(() => vi.unstubAllGlobals());

test("sem gosto e sem livros não há fileiras", () => {
  expect(readerRows(input(), 0)).toEqual([]);
});

test("quem contou o gosto vê livros puxados pelo que ama, sem repetir nem trazer o que ela já ama", () => {
  const rows = readerRows(input({ taste: { ...taste, loved: ["o-hobbit", "duna"], genres: ["Terror"] } }), 0);
  expect(rows[0]!.title).toBe("Porque você ama O Hobbit");
  expect(rows.map((r) => r.title)).toContain("Mais de Terror");
  expect(rows.length).toBeLessThanOrEqual(4);
  const all = titles(rows);
  expect(new Set(all).size).toBe(all.length);
  expect(all).not.toContain("O Hobbit");
  expect(rows.flatMap((r) => r.books).every((b) => b.place === "fora" && b.why)).toBe(true);
});

test("quem tem livros vê parecidos com eles, e cada um diz onde está", () => {
  const items = [
    item("O Hobbit", "J. R. R. Tolkien", { isMine: true, houseId: "casa", genre: "Fantasia" }),
    item("Contos Inacabados", "J.R.R. Tolkien", { houseId: "casa", genre: "Fantasia" }),
    item("O Silmarillion", "J. R. R. Tolkien", { houseId: "tia", genre: "Fantasia" }),
    item("Já Lido", "J. R. R. Tolkien", { houseId: "tia", genre: "Fantasia" }),
  ];
  const [row] = readerRows(input({ items, houseId: "casa", reads: [{ bookId: "Já Lido", score: null }], wishes: [{ title: "O Silmarillion", author: "Tolkien" }] }), 0);
  expect(row!.title).toBe("Parecidos com os da sua estante");
  const by = new Map(row!.books.map((b) => [b.title, b]));
  expect(by.get("Contos Inacabados")).toMatchObject({ place: "casa", href: "/livro/Contos Inacabados", why: "Do mesmo autor de O Hobbit", wanted: false });
  expect(by.get("O Silmarillion")).toMatchObject({ place: "familia", wanted: true });
  expect(row!.books.some((b) => b.place === "fora")).toBe(true);
  expect(by.has("O Hobbit") || by.has("Já Lido")).toBe(false);
});

test("Não é pra mim some de todas as sugestões, e Mais assim puxa uma fileira", async () => {
  const loved = { ...taste, loved: ["o-hobbit"] };
  const [first] = readerRows(input({ taste: loved }), 0);
  const no = first!.books[0]!;
  const marks = [mark(no.title, no.author, false)];
  expect(titles(readerRows(input({ taste: loved, marks }), 0))).not.toContain(no.title);
  const items = [item(no.title, no.author, { genre: no.genre }), item("Outro", "Alguém")];
  expect(nextReads(items, [], loved).map((n) => n.title)).toContain(no.title);
  expect(nextReads(items, [], loved, marks).map((n) => n.title)).toEqual(["Outro"]);
  vi.stubGlobal("fetch", async () => Response.json({ docs: [] }));
  expect((await toBuy([], [], 0, 0, loved, marks)).books.map((b) => b.title)).not.toContain(no.title);
  const asked = readerRows(input({ marks: [mark("Duna", "Frank Herbert", true)] }), 0);
  expect(asked[0]!.title).toBe("Mais como Duna");
});

test("o toque em Mais assim traz só o que ainda não está na tela", () => {
  const duna = { title: "Duna", author: "Frank Herbert", genre: "" };
  const first = moreLike(input(), duna, []);
  expect(first).toHaveLength(3);
  const again = moreLike(input(), duna, first.map((b) => b.title.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "")));
  expect(again.length).toBeGreaterThan(0);
  expect(first.map((b) => b.title)).not.toContain(again[0]!.title);
});

test("as perguntas abrem com capas da estante e parecidas", () => {
  expect(startCovers([item("Duna", "Frank Herbert")])).toEqual([]);
  const covers = startCovers([item("Duna", "Frank Herbert", { isMine: true, genre: "Ficção científica" })]);
  expect(covers[0]).toBe("duna");
  expect(covers.length).toBeGreaterThan(3);
});

test("a pessoa marca, muda de ideia e desfaz", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values([{ id: "ana", name: "Ana", email: "ana@example.com" }, { id: "bia", name: "Bia", email: "bia@example.com" }]);
  await setMark(db, "ana", { title: " Duna ", author: "Frank Herbert", genre: "Inventado" }, true);
  await setMark(db, "ana", { title: "Duna", author: "Frank Herbert", genre: "Ficção científica" }, false);
  expect(await getMarks(db, "ana")).toMatchObject([{ title: "Duna", genre: "Ficção científica", more: false }]);
  expect(await getMarks(db, "bia")).toEqual([]);
  await setMark(db, "ana", { title: "Duna", author: "" }, null);
  expect(await getMarks(db, "ana")).toEqual([]);
  await expect(setMark(db, "ana", { title: " ", author: "" }, true)).rejects.toThrow("título");
});

test("uma estante grande não trava o perfil", () => {
  const genres = ["Fantasia", "Romance", "Religião", "História"];
  const items = Array.from({ length: 900 }, (_, i) => item(`Livro ${i}`, `Nome${i % 300} Sobrenome${i % 300}`, { isMine: i % 2 === 0, houseId: "casa", genre: genres[i % 4]!, themes: ["Guerra"] }));
  const start = performance.now();
  expect(readerRows(input({ items, houseId: "casa", taste: { ...taste, loved: ["o-hobbit"] } }), 0).length).toBeGreaterThan(1);
  const took = performance.now() - start;
  expect(took).toBeLessThan(5000);
});
