import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { createDemo } from "@/lib/demo";
import { acceptView } from "@/lib/family-links";
import { getFriendMap } from "@/lib/friend-map";
import { getNotices, setMyHouse } from "@/lib/library";
import { frameOne, layoutMap, zoomAt } from "@/lib/map-layout";
import { getWishes, setWish } from "@/lib/wishes";

let db: Db;
beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values({ id: "ana", name: "Ana", email: "ana@example.com" });
  await setMyHouse(db, "ana", "", { name: "Casa da Ana", address: "" });
  await createDemo(db, "ana");
  await acceptView(db, "ana", (await getNotices(db, "ana")).views[0]!.id);
});

const person = async (name: string) =>
  (await getFriendMap(db, "ana")).flatMap((p) => p.people).find((p) => p.name === `${name} (teste)`)!;
const titles = (books: { title: string }[]) => books.map((b) => b.title);

test("a minha família fica no meio e as amigas em volta", async () => {
  const planets = await getFriendMap(db, "ana");
  expect(planets.map((p) => [p.kind, p.name])).toEqual([
    ["minha", "Silva (teste)"],
    ["familia", "Costa (teste)"],
    ["familia", "Lima (teste)"],
    ["familia", "Souza (teste)"],
    ["amigo", "Rafa (teste)"],
  ]);
});

test("cada pessoa mostra o que leu, quer ler e tem", async () => {
  const igor = await person("Igor");
  expect(titles(igor.read)).toContain("1984");
  expect(titles(igor.wants)).toEqual(["Capitães da Areia"]);
  expect(titles(igor.has)).toContain("O Nome do Vento");
  expect(igor.wants[0]).toMatchObject({ owned: true, href: null });
});

test("livro escondido ou só da casa não aparece para a família amiga", async () => {
  const [one] = await db.select().from(schema.book).where(eq(schema.book.title, "Grande Sertão: Veredas"));
  const seen = async () => {
    const marina = await person("Marina");
    return titles([...marina.read, ...marina.has]).includes("Grande Sertão: Veredas");
  };
  expect(await seen()).toBe(true);
  await db.update(schema.book).set({ privacy: "escondido" }).where(eq(schema.book.id, one!.id));
  expect(await seen()).toBe(false);
  await db.update(schema.book).set({ privacy: "aberto", houseOnly: true }).where(eq(schema.book.id, one!.id));
  expect(await seen()).toBe(false);
});

test("quero ler entra uma vez, sem acento fazer diferença, e sai", async () => {
  const book = { title: "Memórias Póstumas", author: "Machado de Assis", coverUrl: "https://ruim.example.com/x.jpg" };
  await setWish(db, "ana", book, true);
  await setWish(db, "ana", { ...book, title: "memorias postumas" }, true);
  expect(await getWishes(db, ["ana"])).toMatchObject([{ title: "Memórias Póstumas", coverUrl: null }]);
  await setWish(db, "ana", book, false);
  expect(await getWishes(db, ["ana"])).toEqual([]);
});

test("as famílias não se encostam, em pé ou deitado", () => {
  for (const view of [{ width: 350, height: 560 }, { width: 1100, height: 600 }])
    for (let n = 1; n <= 9; n++) {
      const spots = layoutMap([3, ...Array.from({ length: n }, (_, i) => (i % 5) + 1)].map((people) => ({ people, alone: false })), view);
      spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.halo + b.halo)));
      expect(frameOne(spots[0]!, view).k).toBeGreaterThan(0.6);
    }
});

test("o zoom mantém no lugar o ponto embaixo do dedo", () => {
  const at = { x: 100, y: 80 };
  const before = { x: 10, y: 20, k: 1 };
  const after = zoomAt(before, at, 1.5, [0.2, 2]);
  expect((at.x - after.x) / after.k).toBeCloseTo((at.x - before.x) / before.k);
  expect((at.y - after.y) / after.k).toBeCloseTo((at.y - before.y) / before.k);
  expect(zoomAt(before, at, 100, [0.2, 2]).k).toBe(2);
});
