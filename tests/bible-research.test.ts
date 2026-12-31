import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { generateKeyPair, SignJWT } from "jose";
import { beforeEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { placeName } from "@/components/bible-links";
import { wrongIn } from "@/lib/bible-links";
import { giveBack, prepare, researchedLinks, saveAnswers } from "@/lib/bible-research";
import { bibleLinks } from "@/lib/bible-shelf";
import { AUDIENCE, isRoutine } from "@/lib/github-routine";

let db: Db;
const at = new Date("2027-01-10T06:20:00Z");
const later = (hours: number) => new Date(at.getTime() + hours * 3_600_000);
const add = (title: string, author = "Autor Qualquer", more: Partial<typeof schema.book.$inferInsert> = {}) =>
  db.insert(schema.book).values({ ownerId: "ana", title, author, createdAt: new Date("2027-01-09T12:00:00Z"), ...more });

beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "Ana", email: "ana@example.com" });
});

test("sem livro novo não há pedido", async () => {
  expect(await prepare(db, at)).toBeNull();
  await add("Livro antigo", "Alguém", { createdAt: new Date("2026-12-30T12:00:00Z") });
  await add("Escondido", "Alguém", { privacy: "escondido" });
  await add("Só da casa", "Alguém", { houseOnly: true });
  await add("Tirado", "Alguém", { removedAt: at });
  await add("Bíblia de Estudo", "Vários");
  await add("O profeta relutante", "Rich Lusk");
  await add("Estudo sobre Jonas", "Alguém", { genre: "Religião" });
  expect(await prepare(db, at)).toBeNull();
});

test("pesquisa cada obra uma vez, tenha relação ou não", async () => {
  await add("Deus no banco dos réus", "C. S. Lewis");
  await add("Deus no banco dos réus", "C.S. Lewis");
  await add("Dom Casmurro", "Machado de Assis");
  const asked = (await prepare(db, at))!;
  expect(asked.books.map((b) => b.title).sort()).toEqual(["Deus no banco dos réus", "Dom Casmurro"]);
  expect(JSON.stringify(asked)).not.toMatch(/ana/i);
  // No mesmo dia não pede de novo.
  expect(await prepare(db, later(1))).toBeNull();

  const [lewis, dom] = ["Deus no banco dos réus", "Dom Casmurro"].map((t) => asked.books.find((b) => b.title === t)!.key) as [string, string];
  expect(await saveAnswers(db, "outra senha", [{ key: lewis, direct: "", theme: "" }], later(1))).toBeNull();
  expect(await saveAnswers(db, asked.ticket, [{ key: lewis, direct: "", theme: "" }], later(25))).toBeNull();
  const result = await saveAnswers(db, asked.ticket, [
    { key: lewis, direct: "", theme: "rm 99" },
    { key: "intruso:x", direct: "gn", theme: "" },
    { key: dom, direct: "", theme: "" },
  ], later(1));
  expect(result!.saved).toEqual([dom]);
  expect(result!.wrong.map((w) => w.key)).toEqual([lewis, "intruso:x"]);
  expect((await saveAnswers(db, asked.ticket, [{ key: lewis, direct: "1co 15", theme: "rm 1-2" }], later(1)))!.saved).toEqual([lewis]);

  const researched = await researchedLinks(db);
  const places = (title: string, author: string) => bibleLinks({ title, author, genre: "", themes: [] }, researched).map(placeName);
  expect(places("Deus no Banco dos Réus", "Clive Staples Lewis")).toEqual(["1 Coríntios 15", "Romanos 1 e 2"]);
  expect(places("Deus no banco dos réus", "Outra Pessoa")).toEqual([]);
  expect(places("Dom Casmurro", "Machado de Assis")).toEqual([]);

  expect(await prepare(db, later(48))).toBeNull();
  await add("Livro do dia seguinte");
  expect((await prepare(db, later(48)))!.books.map((b) => b.title)).toEqual(["Livro do dia seguinte"]);
});

test("sem resposta, pede no máximo 3 vezes", async () => {
  await add("Sem resposta");
  for (const day of [0, 1, 2]) expect((await prepare(db, later(day * 24)))!.books).toHaveLength(1);
  expect(await prepare(db, later(72))).toBeNull();
});

test("se a tarefa não foi acionada, o pedido não conta", async () => {
  await add("Novo");
  const first = (await prepare(db, at))!;
  await giveBack(db, first.ticket);
  expect(await db.select().from(schema.bibleResearch)).toEqual([]);
  const second = (await prepare(db, at))!;
  const [row] = await db.select().from(schema.bibleResearch);
  expect([row!.tries, row!.ticket === second.ticket]).toEqual([1, false]);
  const third = (await prepare(db, later(24)))!;
  await giveBack(db, third.ticket);
  expect((await db.select().from(schema.bibleResearch))[0]!.tries).toBe(1);
  expect((await prepare(db, later(24)))!.books).toHaveLength(1);
});

test("só a rotina deste repositório, no ramo de produção, pergunta pelos livros", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const keys = async () => publicKey;
  const right = { repository_owner_id: "39069174", workflow_ref: "Luneciux/lib-indie/.github/workflows/livros-novos.yml@refs/heads/claude/project-thread-zs84r3" };
  const ask = async (claims: Record<string, string>, audience = AUDIENCE, key = privateKey) => {
    const token = await new SignJWT(claims).setProtectedHeader({ alg: "RS256" }).setIssuer("https://token.actions.githubusercontent.com").setAudience(audience).setExpirationTime("5m").sign(key);
    return isRoutine(new Request("https://x", { headers: { authorization: `Bearer ${token}` } }), keys);
  };
  vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await ask(right)).toBe(true);
  expect(await ask({ ...right, workflow_ref: right.workflow_ref.replace("zs84r3", "outro") })).toBe(false);
  expect(await ask({ ...right, repository_owner_id: "1" })).toBe(false);
  expect(await ask(right, "outro")).toBe(false);
  expect(await ask(right, AUDIENCE, (await generateKeyPair("RS256")).privateKey)).toBe(false);
  expect(await isRoutine(new Request("https://x"), keys)).toBe(false);
});

test("confere siglas e capítulos", () => {
  expect(wrongIn("ef 5-6, tg 1+4, sl, 1co 13")).toEqual([]);
  expect(wrongIn("")).toEqual([]);
  expect(wrongIn("ef 7, xx 1, gn 3-2, rm um, tb 1")).toEqual(["ef 7", "xx 1", "gn 3-2", "rm um", "tb 1"]);
});
