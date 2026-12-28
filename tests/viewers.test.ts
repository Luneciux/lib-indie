import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { setAdmin } from "@/lib/family-roles";
import * as links from "@/lib/family-links";
import * as lib from "@/lib/library";
import * as reads from "@/lib/reading";

let db: Db;
let silva = "";
let book = "";

/** Ana é dona da família, com a bia de admin. O caio mora em outra cidade. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  await setAdmin(db, "ana", silva, "bia", true);
  book = (await lib.addBooks(db, "ana", [{ title: "Vidas Secas" }]))[0]!.id;
  await lib.setPrivacy(db, "ana", (await lib.addBooks(db, "ana", [{ title: "Diário" }]))[0]!.id, "escondido");
  await lib.addBooks(db, "caio", [{ title: "Duna" }]);
  await reads.saveReview(db, "ana", book, { answers: { geral: 5 }, comment: "", audio: { type: "audio/webm", data: new Uint8Array([7]) } });
});

test("só o dono chama, e a visita vê livros e notas sem entrar na família", async () => {
  await expect(links.inviteViewer(db, "bia", silva, "caio")).rejects.toThrow("Só o dono");
  await expect(lib.createInvite(db, "bia", "visita", silva)).rejects.toThrow("Só o dono");
  await expect(links.acceptView(db, "caio", silva)).rejects.toThrow("cancelado");
  await links.inviteViewer(db, "ana", silva, "caio");
  expect((await lib.getNotices(db, "caio")).views).toMatchObject([{ id: silva, familyName: "Silva", ownerName: "ana" }]);
  expect(await links.friendsOfMine(db, "caio")).toEqual([]);

  await links.acceptView(db, "caio", silva);
  expect((await lib.getNotices(db, "caio")).count).toBe(0);
  const [group] = await links.friendsOfMine(db, "caio");
  expect(group).toMatchObject({ kind: "familia", name: "Silva", members: ["ana", "bia"] });
  expect(group!.books.map((b) => b.title)).toEqual(["Vidas Secas"]);
  expect(await reads.getReviewAudio(db, "caio", "ana", book)).not.toBeNull();
  // Continua de fora: nem membro, nem a página do livro, nem a lista de visitas.
  expect(await lib.getFamilies(db, "caio")).toEqual([]);
  expect(await lib.getBook(db, "caio", book)).toBeNull();
  await expect(links.getViewers(db, "caio", silva)).rejects.toThrow("não está nessa");
  // A família não passa a ver os livros dele.
  expect(await links.friendsOfMine(db, "ana")).toEqual([]);
});

test("o dono tira a visita, e ela também pode sair", async () => {
  await links.inviteViewer(db, "ana", silva, "caio");
  await links.acceptView(db, "caio", silva);
  expect(await links.getViewers(db, "bia", silva)).toMatchObject([{ id: "caio" }]);
  await expect(links.removeViewer(db, "bia", silva, "caio")).rejects.toThrow("Só o dono");
  await links.removeViewer(db, "ana", silva, "caio");
  expect(await links.friendsOfMine(db, "caio")).toEqual([]);
  expect(await reads.getReviewAudio(db, "caio", "ana", book)).toBeNull();
  await links.inviteViewer(db, "ana", silva, "caio");
  await links.removeViewer(db, "caio", silva, "caio");
  expect((await lib.getNotices(db, "caio")).views).toEqual([]);
});

test("link de visita não deixa entrar na família", async () => {
  const code = await lib.createInvite(db, "ana", "visita", silva);
  await expect(lib.claimInvite(db, "caio", code)).rejects.toThrow();
  await expect(lib.acceptInvite(db, "bia", code)).rejects.toThrow("já está nessa");
  await lib.acceptInvite(db, "caio", code);
  expect(await lib.getFamilies(db, "caio")).toEqual([]);
  expect(await links.friendsOfMine(db, "caio")).toHaveLength(1);
  await expect(lib.acceptInvite(db, "duda", code)).rejects.toThrow("venceu");
});

test("visita que entra na família deixa de ser visita", async () => {
  await links.inviteViewer(db, "ana", silva, "caio");
  await links.acceptView(db, "caio", silva);
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "familia", silva));
  expect(await links.getViewers(db, "ana", silva)).toEqual([]);
  await lib.leaveFamily(db, "caio", silva);
  expect(await links.friendsOfMine(db, "caio")).toEqual([]);
});
