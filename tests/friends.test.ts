import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { friendShelf, friendsOfMine, getFriendBooks, getFriendMap, recommendations } from "@/lib/friends";
import * as lending from "@/lib/lending";
import * as lib from "@/lib/library";
import { frameOne, layoutMap, zoomAt } from "@/lib/map-layout";
import * as reads from "@/lib/reading";
import { getWishes, getWishList, setWish } from "@/lib/wishes";

let db: Db;
let silva = "";
const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const titles = (books: { title: string }[]) => books.map((b) => b.title);
const rate = (who: string, id: string, audio = false) =>
  reads.saveReview(db, who, id, { answers: { geral: 5 }, comment: "", ...(audio && { audio: { type: "audio/webm", data: new Uint8Array([7]) } }) });
const friend = async (who: string, id: string) => (await getFriendBooks(db, who)).find((f) => f.id === id)!;

/** Ana e bia são da mesma família. O caio é de fora, amigo da ana. A duda não conhece ninguém. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "amigo"));
});

test("vejo o que o amigo leu, mesmo em livro de outra pessoa, sem saber de quem é", async () => {
  const hers = await add("bia", "Vidas Secas");
  const own = await add("ana", "Duna");
  await add("bia", "Iracema");
  await rate("ana", hers, true);
  await reads.startReading(db, "ana", own);
  await setWish(db, "ana", { title: "1984", author: "", coverUrl: null }, true);

  const ana = await friend("caio", "ana");
  expect(titles(ana.read)).toEqual(["Duna", "Vidas Secas"]);
  expect(ana.read).toMatchObject([{ reading: true }, { score: 100 }]);
  expect(titles(ana.wants)).toEqual(["1984"]);
  expect(titles(ana.has)).toEqual(["Duna"]);
  // Nada diz que o livro é da bia, nem que ele é de outra pessoa.
  const [shelf] = await friendsOfMine(db, "caio");
  expect(JSON.stringify([ana, shelf])).not.toContain("bia");
  expect(await reads.getReviewAudio(db, "caio", "ana", hers)).not.toBeNull();
  expect(await reads.getReviewAudio(db, "duda", "ana", hers)).toBeNull();
  expect(await lib.getBook(db, "caio", hers)).toBeNull();
  expect(await getFriendBooks(db, "duda")).toEqual([]);
  expect(titles(await recommendations(db, "caio", await friendsOfMine(db, "caio")))).toEqual(["Vidas Secas"]);
});

test("livro escondido ou só da casa não aparece no que o amigo leu", async () => {
  const id = await add("bia", "Diário");
  await rate("ana", id);
  expect(titles((await friend("caio", "ana")).read)).toEqual(["Diário"]);
  await db.update(schema.book).set({ houseOnly: true }).where(eq(schema.book.id, id));
  expect((await friend("caio", "ana")).read).toEqual([]);
  await db.update(schema.book).set({ houseOnly: false, privacy: "escondido" }).where(eq(schema.book.id, id));
  expect((await friend("caio", "ana")).read).toEqual([]);
});

test("peço um livro ao amigo, ele empresta e o pedido some", async () => {
  const id = await add("ana", "Duna");
  const hers = await add("bia", "Iracema");
  await expect(lending.joinQueue(db, "duda", id)).rejects.toThrow("não encontrado");
  // Só dá para pedir o que é do amigo.
  await rate("ana", hers);
  await expect(lending.joinQueue(db, "caio", hers)).rejects.toThrow("não encontrado");
  const shelf = await friendShelf(db, "caio", (await friendsOfMine(db, "caio"))[0]!);
  expect(shelf.map((b) => [b.title, b.copyId])).toEqual([["Iracema", null], ["Duna", id]]);

  await lending.joinQueue(db, "caio", id);
  expect(await lending.getMyRequests(db, "caio")).toEqual([id]);
  expect((await lending.getLoanNotices(db, "ana")).wanted).toMatchObject([{ id, first: "caio" }]);
  expect((await lending.getLoanNotices(db, "caio")).turns).toMatchObject([{ id, friend: true, ownerName: "ana" }]);
  expect((await lending.getQueue(db, { id, ownerId: "ana" })).map((q) => q.id)).toEqual(["caio"]);

  await lib.lendBook(db, "ana", id, { borrower: "user:caio", dueOn: "" });
  expect(await lending.getMyRequests(db, "caio")).toEqual([]);
  expect(titles(await lib.getBorrowed(db, "caio"))).toEqual(["Duna"]);
  await expect(lending.joinQueue(db, "caio", id)).rejects.toThrow("já está com você");
});

test("quem deixa de ser amigo perde o lugar na fila", async () => {
  const id = await add("ana", "Duna");
  await lending.joinQueue(db, "caio", id);
  await lib.removeFriend(db, "ana", "caio");
  expect(await lending.getQueue(db, { id, ownerId: "ana" })).toEqual([]);
  expect((await lending.getLoanNotices(db, "ana")).wanted).toEqual([]);
  expect((await lending.getLoanNotices(db, "caio")).turns).toEqual([]);
});

test("no mapa, a família fica no meio e os amigos de fora em volta", async () => {
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "amigo"));
  const map = await getFriendMap(db, "ana", await getFriendBooks(db, "ana"));
  expect(map.map((p) => [p.kind, p.name, p.people.length])).toEqual([["minha", "Silva", 2], ["amigo", "caio", 1]]);
});

test("link antigo, de só olhar a família, não vale mais", async () => {
  await db.insert(schema.invite).values({ code: "velho", fromUserId: "ana", familyId: silva, viewer: true, expiresAt: new Date(Date.now() + 1e8) });
  expect(await lib.getInvite(db, "velho")).toBeNull();
  await expect(lib.acceptInvite(db, "duda", "velho")).rejects.toThrow("venceu");
  await expect(lib.claimInvite(db, "duda", "velho")).rejects.toThrow("venceu");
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

test("a lista quero ler junta o salvo e aponta para o livro da estante", async () => {
  const id = await add("bia", "Duna");
  await setWish(db, "ana", { title: "Duna", author: "", coverUrl: null }, true);
  await setWish(db, "ana", { title: "Iracema", author: "", coverUrl: null }, true);
  const list = await getWishList(db, "ana");
  expect(list.map((b) => [b.title, b.href])).toEqual(expect.arrayContaining([["Duna", `/livro/${id}`], ["Iracema", undefined]]));
  expect(await getWishList(db, "caio")).toEqual([]);
});
