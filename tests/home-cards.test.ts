import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { favoriteCard, raffleCard, streakCard, todayCard, weave } from "@/lib/home-cards";
import { likeThing } from "@/lib/retro";
import * as lib from "@/lib/library";
import type { PlanView } from "@/lib/roadmaps";

const b = (id: string, more = {}) => ({ id, title: id, author: "", coverUrl: "/capa/1", read: false, reading: false, ...more });

test("a leitura de hoje mostra o que falta e some quando tudo foi marcado", () => {
  const plan = (done: boolean, startsOn = "2027-01-01") =>
    ({ id: "p", name: "Bíblia", startsOn, today: "2027-01-01", passages: null, books: null, bible: { today: [1, 2, 3, 4, 5].map((chapter) => ({ book: "gn", chapter, done: done || chapter === 1 })) } }) as unknown as PlanView;
  expect(todayCard([plan(true), plan(false)])).toMatchObject({ lines: ["Gênesis 2", "Gênesis 3", "Gênesis 4"], more: 1, done: 1, total: 5 });
  expect(todayCard([plan(true), plan(false, "2027-01-02")])).toBeNull();
});

test("o sorteio só tem livro em casa, com capa e que ainda não li", () => {
  const shelf = [b("A"), b("B"), b("C"), b("lido", { read: true }), b("lendo", { reading: true }), b("sem capa", { coverUrl: null }), b("fora")];
  const away = [{ id: "fora", withWhom: "Beto", withMe: false }, { id: "A", withWhom: "Eu", withMe: true }];
  const card = raffleCard(shelf, away);
  expect(card?.kind === "sorteio" && card.books.map((x) => x.id).sort()).toEqual(["A", "B", "C"]);
  expect(raffleCard(shelf.slice(1), away)).toBeNull();
});

test("sequência, altura e ordem do carrossel", () => {
  expect([streakCard({ streak: 1, today: true }), streakCard({ streak: 2, today: false })]).toEqual([null, { kind: "sequencia", days: 2, today: false }]);
  expect([3, 9, 28, 50].map(likeThing)).toEqual([null, "a altura de uma caneca", "quase uma régua", "mais que um gato sentado"]);
  expect(weave(["x", "y"], [1, 2, 3])).toEqual(["x", 1, "y", 2, 3]);
});

test("o favorito é o de maior nota do mês, ou do mês passado, e nunca um escondido", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "Ana", email: "ana@example.com" });
  const [good, best, secret] = await lib.addBooks(db, "ana", ["Bom", "Ótimo", "Segredo"].map((title) => ({ title })));
  const items = [good!, best!, secret!].map((x, i) => ({ id: x.id, title: ["Bom", "Ótimo", "Segredo"][i]!, author: "", coverUrl: null, privacy: i === 2 ? ("escondido" as const) : ("aberto" as const) }));
  const at = new Date("2026-12-10T12:00:00Z");
  await db.insert(schema.review).values([[good, 75], [best, 96], [secret, 100]].map(([x, score]) => ({ userId: "ana", bookId: (x as { id: string }).id, answers: {}, score: score as number, createdAt: at })));
  expect(await favoriteCard(db, "ana", items, "2026-12-31")).toMatchObject({ book: { title: "Ótimo" }, score: "9,6", month: "dezembro", family: false });
  expect(await favoriteCard(db, "ana", items, "2027-01-01")).toMatchObject({ book: { title: "Ótimo" }, month: "dezembro" });
  expect(await favoriteCard(db, "ana", items, "2027-02-01")).toBeNull();
});
