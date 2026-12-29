import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { readerType } from "@/lib/reader-type";
import { nextReads, toBuy } from "@/lib/suggestions";
import { getTaste, saveTaste } from "@/lib/taste";

const none = { genres: [], themes: [], authors: "", pace: "", size: "", habit: "" };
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
  await saveTaste(db, "ana", { genres: ["Romance", "Outros", "Inventado"], themes: ["Amor", "X"], authors: "Tolkien, tolkien,  Clarice  Lispector,", pace: "sempre", size: "enorme", habit: "um" });
  expect(await getTaste(db, "ana")).toEqual({ genres: ["Romance"], themes: ["Amor"], authors: ["Tolkien", "Clarice Lispector"], pace: "sempre", size: "", habit: "um" });
});

test("tipo de leitor", () => {
  expect(readerType(["Fantasia", "Quadrinhos", "Romance"], "").name).toBe("Viajante de mundos");
  expect(readerType(["Terror", "História"], "").name).toBe("Detetive de poltrona");
  expect(readerType(["Terror", "História", "Romance", "Negócios"], "").name).toBe("Gosto sem fronteira");
  expect(readerType([], "fases")).toMatchObject({ name: "Página em branco" });
});

const taste = { genres: ["Poesia"], themes: ["Guerra"], authors: ["Cecília Meireles"], pace: "", size: "", habit: "" };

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
