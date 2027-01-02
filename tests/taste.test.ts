import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { AXES, chooseDuels, cleanPicks, DUELS, DUELS_PER_GAME } from "@/lib/reader-traits";
import { buildReader, KINDS } from "@/lib/reader-type";
import { nextReads, readSignal, toBuy } from "@/lib/suggestions";
import { cleanThemes, GENRES } from "@/lib/genres";
import { FIRST_COVERS, LOVED } from "@/lib/loved-books";
import { likedGenres } from "@/lib/genres";
import { getTaste, saveLoved, savePicks, saveTaste, skipTaste } from "@/lib/taste";

const none = { genres: [], themes: [], authors: "", pace: "", size: "", habit: "", loved: [], picks: [], christian: null };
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
  await saveTaste(db, "ana", { genres: ["Romance", "Outros", "Inventado"], themes: ["Amor", "X"], authors: "Tolkien, tolkien,  Clarice  Lispector,", pace: "sempre", size: "enorme", habit: "um", loved: ["dom-casmurro", "inventado"], picks: ["dom-casmurro>torto-arado", "duna>it"], christian: true });
  expect(await getTaste(db, "ana")).toEqual({ genres: ["Romance"], themes: ["Amor"], authors: ["Tolkien", "Clarice Lispector"], pace: "sempre", size: "", habit: "um", loved: ["dom-casmurro"], picks: ["dom-casmurro>torto-arado"], christian: true });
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

test("deixar o perfil para depois não apaga as respostas", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "ana", email: "ana@example.com" });
  await skipTaste(db, "ana");
  expect(await getTaste(db, "ana")).toMatchObject({ genres: [], loved: null, christian: null });
  await saveTaste(db, "ana", { ...none, genres: ["Romance"], christian: true });
  await skipTaste(db, "ana");
  const taste = await getTaste(db, "ana");
  expect(taste).toMatchObject({ genres: ["Romance"], christian: true });
  // Cristianismo é um gosto como os outros: nas sugestões, vale como Religião.
  expect(likedGenres(taste)).toEqual(["Romance", "Religião"]);
});

test("a lista de livros amados só usa gêneros e temas do app, sem id repetido", () => {
  expect(new Set(LOVED.map((b) => b.id)).size).toBe(LOVED.length);
  for (const b of LOVED) {
    expect(GENRES).toContain(b.genre);
    expect(cleanThemes(b.themes)).toHaveLength(b.themes.length);
  }
});

test("os estilos dos nomes existem na seleção, e as capas e os duelos apontam para livros dela", () => {
  const ids = LOVED.map((b) => b.id);
  const styles = LOVED.map((b) => b.style);
  for (const kind of KINDS) for (const v of kind.variants) if ("styles" in v) expect(v.styles.some((s) => styles.includes(s)), v.name).toBe(true);
  for (const id of [...FIRST_COVERS, ...DUELS.flatMap((d) => d.sides.map((s) => s.id))]) expect(ids).toContain(id);
  // O lado esquerdo puxa mesmo para a esquerda.
  for (const d of DUELS) {
    const axis = AXES.findIndex((a) => a.key === d.axis);
    const [left, right] = d.sides.map((s) => LOVED.find((b) => b.id === s.id)!.traits[axis]!);
    expect(left!, d.sides[0].id).toBeLessThan(right!);
  }
});

const told = { genres: [] as string[], loved: [] as string[], picks: [] as string[], pace: "" };

test("o tipo de leitor fica mais específico com os livros", () => {
  expect(buildReader({ ...told, genres: ["Terror", "História", "Romance", "Negócios"] }).name).toBe("Gosto sem fronteira");
  expect(buildReader({ ...told, pace: "fases" })).toMatchObject({ name: "Página em branco", empty: true });
  expect(buildReader({ ...told, loved: ["o-hobbit", "mistborn", "o-senhor-dos-aneis"] })).toMatchObject({ name: "Mapa aberto", tone: "lilac" });
  expect(buildReader({ ...told, loved: ["e-nao-sobrou-nenhum", "um-estudo-em-vermelho"] }).name).toBe("Lupa e chá");
  const mixed = buildReader({ ...told, loved: ["o-hobbit", "duna", "sapiens"], genres: ["Fantasia"] });
  expect(mixed.mix.map((m) => m.name)).toEqual(["Viajante de mundos", "Mente curiosa"]);
  expect(mixed.mix.reduce((sum, m) => sum + m.percent, 0)).toBe(100);
});

test("os duelos e as leituras mexem nos medidores", () => {
  const world = (picks: string[]) => buildReader({ ...told, genres: ["Romance"], picks }).traits[0]!;
  expect(world(["o-hobbit>capitaes-da-areia"])).toBeGreaterThan(world([]));
  expect(world(["capitaes-da-areia>o-hobbit"])).toBeLessThan(world([]));
  const items = [item("Duna", "Frank Herbert", { genre: "Ficção científica" }), item("Chato", "Fulano", { genre: "Terror" }), item("Outro", "Beltrano", { genre: "Poesia" })];
  const signal = readSignal(items, [{ bookId: "Duna", score: 90 }, { bookId: "Chato", score: 20 }, { bookId: "Outro", score: null }]);
  expect(signal).toEqual({ count: 3, genres: { Poesia: 0.5 }, known: { duna: 90 / 80 } });
  expect(buildReader(told, signal).name).toBe("Tripulação do amanhã");
});

test("cada partida traz um duelo de cada eixo, perto do gosto, e não repete os já jogados", () => {
  const first = chooseDuels(LOVED, ["o-hobbit"], []);
  expect(first).toHaveLength(DUELS_PER_GAME);
  expect(new Set(first.map((d) => d.axis)).size).toBe(AXES.length);
  expect(first.some((d) => d.sides.some((s) => s.id === "o-hobbit"))).toBe(false);
  const picks = first.map((d) => `${d.sides[0].id}>${d.sides[1].id}`);
  expect(chooseDuels(LOVED, ["o-hobbit"], picks).filter((d) => first.includes(d))).toHaveLength(0);
  expect(cleanPicks(["duna>it", ...picks, `${first[0]!.sides[1].id}>${first[0]!.sides[0].id}`])).toHaveLength(DUELS_PER_GAME);
});

test("jogar os duelos depois não mexe nas outras respostas", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "Ana", email: "ana@example.com" });
  await db.insert(schema.readerProfile).values({ userId: "ana", genres: ["Terror"], loved: ["it"] });
  expect(await getTaste(db, "ana")).toMatchObject({ picks: null });
  await savePicks(db, "ana", ["duna>steve-jobs"]);
  await savePicks(db, "ana", ["steve-jobs>duna", "torto-arado>dom-casmurro"]);
  expect(await getTaste(db, "ana")).toMatchObject({ genres: ["Terror"], loved: ["it"], picks: ["steve-jobs>duna", "torto-arado>dom-casmurro"] });
});

const taste = { genres: ["Poesia"], themes: ["Guerra"], authors: ["Cecília Meireles"], pace: "", size: "", habit: "", loved: null, picks: null, christian: null };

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
  expect(books.map((b) => b.title)).toContain("Helena");
  expect(books.map((b) => b.title)).not.toContain("Dom Casmurro");
  // A seleção do app completa, com o motivo.
  expect(books.find((b) => b.title === "Vidas Secas")?.why).toBe("Clássico brasileiro, como Dom Casmurro");
});

test("o que li e não gostei segura os parecidos", () => {
  const items = [item("Ruim", "Fulano", { genre: "Terror" }), item("Ruim 2", "Fulano", { genre: "Terror", addedAt: 9 }), item("Neutro", "Sicrano")];
  const next = nextReads(items, [{ bookId: "Ruim", score: 10 }]);
  expect(next.map((n) => n.title)).toEqual(["Neutro", "Ruim 2"]);
  expect(next[1]!.fits).toBe(false);
});
