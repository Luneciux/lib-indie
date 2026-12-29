import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { deleteEssay, essaysOf, excerpt, readingMinutes, saveEssay } from "@/lib/essays";
import { friendShelf, friendsOfMine } from "@/lib/friends";
import * as lib from "@/lib/library";
import { dropCopy } from "@/lib/merge";
import { reviewsOf, saveReview } from "@/lib/reading";
import { average } from "@/lib/review-score";

let db: Db;
let hers = "";
let his = "";
const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;

/** Ana e bia são da mesma família, com um exemplar cada. A duda é de fora. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  await lib.setMyHouse(db, "ana", "", { name: "Casa da ana", address: "" });
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva), { house: { name: "Casa da bia", address: "" } });
  hers = await add("ana", "Vidas Secas");
  his = await add("bia", "Vidas secas");
});

test("uma resenha por pessoa e obra, em qualquer exemplar", async () => {
  await saveEssay(db, "ana", hers, { title: " Seco ", body: " Lindo. " });
  await saveEssay(db, "ana", his, { title: "", body: "Mudei." });
  expect(await essaysOf(db, [hers, his], ["ana", "bia"])).toMatchObject([{ bookId: hers, title: "Sobre Vidas secas", body: "Mudei." }]);
  await expect(saveEssay(db, "ana", hers, { title: "x", body: " " })).rejects.toThrow("Escreva a resenha");
  await expect(saveEssay(db, "duda", hers, { title: "x", body: "y" })).rejects.toThrow("não encontrado");
  await deleteEssay(db, "bia", hers);
  expect(await essaysOf(db, [hers], ["ana"])).toHaveLength(1);
  await deleteEssay(db, "ana", his);
  expect(await essaysOf(db, [hers], ["ana"])).toEqual([]);
});

test("a resenha acompanha o livro quando dois exemplares viram um", async () => {
  await saveEssay(db, "bia", his, { title: "t", body: "b" });
  await db.transaction((tx) => dropCopy(tx, his, hers));
  expect(await essaysOf(db, [hers], ["bia"])).toMatchObject([{ bookId: hers, body: "b" }]);
});

test("o amigo lê a resenha", async () => {
  await db.insert(schema.friendship).values({ userA: "ana", userB: "duda" });
  await saveReview(db, "ana", hers, { answers: { geral: 5 }, comment: "" });
  await saveEssay(db, "ana", hers, { title: "Seco", body: "Lindo." });
  const [ana] = await friendsOfMine(db, "duda");
  expect((await friendShelf(db, "duda", ana!)).map((b) => b.essay?.title)).toEqual(["Seco"]);
});

test("as perguntas da IA ficam na avaliação e saem quando a pessoa refaz sem elas", async () => {
  const questions = [{ id: "qualquer", text: "A Baleia emocionou você?", about: "final" }];
  await saveReview(db, "ana", hers, { answers: { geral: 5, ia1: 3, ia9: 1 }, questions, comment: "" });
  expect(await reviewsOf(db, [hers], ["ana"])).toMatchObject([{ score: 88, answers: { geral: 5, ia1: 3 }, questions: [{ id: "ia1", about: "final" }] }]);
  await saveReview(db, "ana", hers, { answers: { geral: 5, ia1: 3 }, comment: "" });
  expect((await reviewsOf(db, [hers], ["ana"]))[0]).toMatchObject({ score: 100, answers: { geral: 5 }, questions: [] });
});

test("dá para salvar só texto, só nota ou só áudio, e nada não vale", async () => {
  const mine = async () => (await reviewsOf(db, [hers], ["ana"]))[0];
  await expect(saveReview(db, "ana", hers, { answers: {}, comment: " " })).rejects.toThrow("Dê uma nota");
  await saveReview(db, "ana", hers, { answers: {}, comment: "Gostei" });
  expect(await mine()).toMatchObject({ score: null, comment: "Gostei" });
  await saveReview(db, "ana", hers, { answers: {}, score: 0, comment: "", audio: { type: "audio/webm", data: new Uint8Array([1]) } });
  expect(await mine()).toMatchObject({ score: 0, comment: "", hasAudio: true });
  await saveReview(db, "ana", hers, { answers: {}, comment: "" });
  expect(await mine()).toMatchObject({ score: null, hasAudio: true });
  await expect(saveReview(db, "ana", hers, { answers: {}, comment: "", audio: null })).rejects.toThrow("Dê uma nota");
  await expect(saveReview(db, "ana", hers, { answers: {}, score: 101, comment: "" })).rejects.toThrow("inválida");
  expect(average([null, 80, null])).toBe(80);
  expect(average([null])).toBeNull();
});

test("começo e tempo de leitura", () => {
  expect(excerpt("curto")).toBe("curto");
  expect(excerpt("uma frase, que continua", 12)).toBe("uma frase…");
  expect(readingMinutes("a")).toBe(1);
  expect(readingMinutes("a ".repeat(900))).toBe(5);
});
