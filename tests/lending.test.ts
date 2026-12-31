import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { createDemo, deleteDemo } from "@/lib/demo";
import { friendsOfMine } from "@/lib/friends";
import * as roles from "@/lib/family-roles";
import * as lending from "@/lib/lending";
import * as lib from "@/lib/library";
import { saveReview } from "@/lib/reading";
import { getShared, getSharedAudio, isSharedCover, shareBook, unshareBook } from "@/lib/shares";

let db: Db;
let silva = "";

const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const lend = (by: string, id: string, to: string, dueOn = "") => lib.lendBook(db, by, id, { borrower: `user:${to}`, dueOn });
const daysAgo = (id: string, days: number) =>
  db.update(schema.loan).set({ lentAt: new Date(Date.now() - days * 86_400_000) }).where(eq(schema.loan.bookId, id));
const notices = (who: string) => lending.getLoanNotices(db, who);
const role = async (who: string) => (await lib.getFamilies(db, "ana"))[0]!.members.find((m) => m.id === who)?.role;
const titles = async (who: string) => (await lib.getShelf(db, who)).map((b) => b.title);

/** Ana é dona da família, com bia e caio. A duda é de fora. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  await lib.setMyHouse(db, "ana", "", { name: "Casa da ana", address: "" });
  silva = await lib.createFamily(db, "ana", "Silva");
  for (const who of ["bia", "caio"])
    await lib.acceptInvite(db, who, await lib.createInvite(db, "ana", "familia", silva), { house: { name: `Casa de ${who}`, address: "" } });
});

test("convite por link cria a casa de quem entra", async () => {
  expect((await lib.getMyHouse(db, "bia"))?.name).toBe("Casa de bia");
  expect((await lib.getFamilies(db, "bia"))[0]!.houses.map((h) => h.name)).toEqual(["Casa da ana", "Casa de bia", "Casa de caio"]);
});

test("o dono dá admin e é o único que edita, passa e apaga a família", async () => {
  await expect(lib.createInvite(db, "bia", "familia", silva)).rejects.toThrow("Só o dono e os admins");
  await expect(roles.setAdmin(db, "bia", silva, "bia", true)).rejects.toThrow("Só o dono");
  await roles.setAdmin(db, "ana", silva, "bia", true);
  expect(await role("bia")).toBe("admin");
  await lib.createInvite(db, "bia", "familia", silva);
  await expect(lib.renameFamily(db, "bia", silva, "Outra")).rejects.toThrow("Só o dono");
  await expect(roles.deleteFamily(db, "bia", silva)).rejects.toThrow("Só o dono");
  await expect(roles.removeMember(db, "bia", silva, "ana")).rejects.toThrow("Só o dono");
  await expect(roles.removeMember(db, "caio", silva, "bia")).rejects.toThrow("Só o dono e os admins");
  await roles.removeMember(db, "bia", silva, "caio");
  expect(await lib.getFamilies(db, "caio")).toEqual([]);

  await roles.passFamily(db, "ana", silva, "bia");
  expect([await role("ana"), await role("bia")]).toEqual(["admin", "dono"]);
  await lib.leaveFamily(db, "bia", silva);
  expect(await role("ana")).toBe("dono");
  await roles.deleteFamily(db, "ana", silva);
  expect(await lib.getFamilies(db, "ana")).toEqual([]);
  expect((await lib.getMyHouse(db, "ana"))?.name).toBe("Casa da ana");
});

test("entra sem mostrar os livros e mostra depois", async () => {
  await add("ana", "Duna");
  await add("duda", "Duna");
  await add("duda", "Vidas Secas");
  await lib.setMyHouse(db, "duda", "", { name: "Casa da duda", address: "" });
  await lib.acceptInvite(db, "duda", await lib.createInvite(db, "ana", "familia", silva), { sharesBooks: false });
  expect(await titles("ana")).toEqual(["Duna"]);
  expect(await titles("duda")).toEqual(["Duna", "Duna", "Vidas Secas"]);
  expect(await roles.previewMyBooks(db, "duda", silva)).toEqual({ total: 2, repeated: ["Duna"] });
  await roles.setSharesBooks(db, "duda", silva, true);
  expect(await titles("ana")).toEqual(["Duna", "Duna", "Vidas Secas"]);
});

test("avisa quem está com o livro depois do prazo, que é de 14 dias até o dono mudar", async () => {
  const id = await add("ana", "Duna");
  await lend("ana", id, "bia");
  await daysAgo(id, 13);
  expect((await notices("bia")).returns).toEqual([]);
  await daysAgo(id, 16);
  expect((await notices("bia")).returns).toMatchObject([{ id, late: true, days: 16, recalledBy: null }]);
  await expect(lending.setReturnDays(db, "ana", 0)).rejects.toThrow("1 a 365");
  await lending.setReturnDays(db, "ana", 30);
  expect((await notices("bia")).count).toBe(0);
  expect((await lib.getBook(db, "ana", id))!.returnDays).toBe(30);
});

test("pedido de volta fica na tela de quem está com o livro até devolver", async () => {
  const id = await add("ana", "Duna");
  await expect(lending.recallBook(db, "caio", id)).rejects.toThrow("já voltou");
  await lend("ana", id, "bia");
  await expect(lending.recallBook(db, "bia", id)).rejects.toThrow("está com você");
  await expect(lending.recallBook(db, "duda", id)).rejects.toThrow("não encontrado");
  await lending.recallBook(db, "caio", id);
  expect((await notices("bia")).returns).toMatchObject([{ id, recalledBy: "caio", late: false }]);
  await expect(lending.cancelRecall(db, "bia", id)).rejects.toThrow("Só quem pediu");
  await lib.returnBook(db, "bia", id);
  expect((await notices("bia")).count).toBe(0);
});

test("quem pegou de fora da família também devolve, e ninguém mais de fora", async () => {
  const id = await add("ana", "Duna");
  await lend("ana", id, "duda");
  await db.insert(schema.user).values({ id: "eva", name: "eva", email: "eva@example.com" });
  await expect(lib.returnBook(db, "eva", id)).rejects.toThrow("não encontrado");
  await lib.returnBook(db, "duda", id);
  expect((await lib.getBook(db, "ana", id))!.loan).toBeNull();
});

test("a fila anda na ordem, e quem pega sai dela", async () => {
  const id = await add("ana", "Duna");
  const queue = async () => (await lending.getQueue(db, { id, ownerId: "ana" })).map((q) => q.id);
  await expect(lending.joinQueue(db, "ana", id)).rejects.toThrow("está em casa");
  await expect(lending.joinQueue(db, "duda", id)).rejects.toThrow("não encontrado");
  await lending.joinQueue(db, "caio", id);
  await lending.joinQueue(db, "bia", id);
  await lending.joinQueue(db, "caio", id);
  expect(await queue()).toEqual(["caio", "bia"]);
  expect((await notices("ana")).wanted).toMatchObject([{ id, first: "caio", more: 1 }]);
  expect((await notices("caio")).turns).toMatchObject([{ id, asked: true }]);
  expect((await notices("bia")).turns).toEqual([]);
  await lend("ana", id, "caio");
  expect(await queue()).toEqual(["bia"]);
  expect((await notices("bia")).turns).toEqual([]);
  await lib.returnBook(db, "ana", id);
  // A bia pediu antes de o livro sair e voltar: agora é a vez dela.
  expect((await notices("bia")).turns).toMatchObject([{ id, asked: false }]);
  await expect(lending.leaveQueue(db, "caio", id, "bia")).rejects.toThrow("Só o dono");
  await roles.removeMember(db, "ana", silva, "bia");
  expect(await queue()).toEqual([]);
});

test("quem pede um livro que está em casa avisa o dono, que empresta ou tira o pedido", async () => {
  const id = await add("ana", "Duna");
  await lib.setPrivacy(db, "ana", id, "bloqueado");
  await lending.joinQueue(db, "bia", id);
  await lending.joinQueue(db, "caio", id);
  const [ask] = (await notices("ana")).wanted;
  expect(ask).toMatchObject({ id, first: "bia", firstId: "bia", canLend: true, more: 1 });
  await lending.leaveQueue(db, "ana", id, ask!.firstId);
  expect((await notices("bia")).turns).toEqual([]);
  await lend("ana", id, "caio");
  expect((await notices("ana")).wanted).toEqual([]);
});

test("link público mostra só o livro e a avaliação de quem mandou, até ser desligado", async () => {
  const id = await add("ana", "Duna");
  await saveReview(db, "bia", id, { answers: { geral: 5 }, comment: "Ótimo", audio: { type: "audio/webm", data: new Uint8Array([1]) } });
  const code = await shareBook(db, "bia", id, false);
  expect(await shareBook(db, "bia", id, false)).toBe(code);
  const shared = (await getShared(db, code))!;
  expect(shared).toMatchObject({ from: "bia", book: { title: "Duna" }, review: { score: 100, comment: "Ótimo", hasAudio: false } });
  expect(JSON.stringify(shared)).not.toContain("ana");
  expect(await getSharedAudio(db, code)).toBeNull();
  await shareBook(db, "bia", id, true);
  expect((await getSharedAudio(db, code))?.type).toBe("audio/webm");

  await lib.setCoverPhoto(db, "ana", id, new Uint8Array([0xff, 0xd8, 0xff]));
  const photo = (await getShared(db, code))!.book.coverUrl!.split("/").pop()!;
  expect(await isSharedCover(db, code, photo)).toBe(true);
  expect(await isSharedCover(db, "outro", photo)).toBe(false);
  await expect(shareBook(db, "duda", id, false)).rejects.toThrow("não encontrado");

  await unshareBook(db, "bia", id);
  expect(await getShared(db, code)).toBeNull();
  const again = await shareBook(db, "bia", id, false);
  await lib.leaveFamily(db, "bia", silva);
  expect(await getShared(db, again)).toBeNull();
});

test("dados de teste entram e saem sem mexer no que é de verdade", async () => {
  const id = await add("ana", "Meu livro");
  const count = async () =>
    Promise.all([schema.user, schema.family, schema.house, schema.book, schema.loan, schema.bookQueue].map((t) => db.$count(t)));
  const before = await count();
  await createDemo(db, "ana");
  await expect(createDemo(db, "ana")).rejects.toThrow("já estão aí");
  expect((await lib.getFamilies(db, "ana")).map((f) => f.name)).toEqual(expect.arrayContaining(["Silva", "Silva (teste)", "Primos (teste)"]));
  const seen = await notices("ana");
  expect([seen.returns.length, seen.turns.length, seen.wanted.length]).toEqual([2, 1, 1]);
  expect((await friendsOfMine(db, "ana")).map((g) => g.name)).toEqual(["Bruno (teste)", "Helena (teste)", "Marina (teste)", "Rafa (teste)"]);
  // Só quem pediu acha as contas, e a família de verdade não vê nada disso.
  expect((await lib.searchUsers(db, "ana", "Beto")).length).toBe(1);
  expect(await lib.searchUsers(db, "bia", "Beto")).toEqual([]);
  expect(await titles("bia")).toEqual(["Meu livro"]);

  const beto = (await lib.searchUsers(db, "ana", "Beto"))[0]!.id;
  await lend("ana", id, beto);
  await deleteDemo(db, "ana");
  expect(await count()).toEqual(before);
  expect((await lib.getBook(db, "ana", id))!.loan).toBeNull();
  expect((await lib.getMyHouse(db, "ana"))?.name).toBe("Casa da ana");
});
