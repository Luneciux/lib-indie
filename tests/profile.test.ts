import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { existsSync } from "node:fs";
import { CHARACTERS, characterUrl } from "@/lib/characters";
import { setDayCheckin } from "@/lib/checkins";
import { addDays, today } from "@/lib/dates";
import { saveEssay } from "@/lib/essays";
import { getProfile, getProfileEssays, getProfilePhoto, saveProfile } from "@/lib/profile";
import { getActivity, isBible } from "@/lib/profile-activity";
import * as reads from "@/lib/reading";
import { setWish } from "@/lib/wishes";

let db: Db;
const jpeg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, n]);
const add = async (owner: string, title: string, extra = {}) => (await lib.addBooks(db, owner, [{ title, ...extra }]))[0]!.id;
const image = async (id: string) => (await db.select({ image: schema.user.image }).from(schema.user).where(eq(schema.user.id, id)))[0]!.image;

/** Ana e bia são da mesma família. O caio é de fora, amigo da ana. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com`, image: id === "ana" ? "https://lh3.googleusercontent.com/a" : null })));
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "amigo"));
});

test("cada um vê o perfil da família e dos amigos, sem livro escondido nem dado de casa para o amigo", async () => {
  const read = await add("ana", "Duna", { genre: "Ficção científica" });
  const now = await add("bia", "Iracema");
  const hidden = await add("ana", "Diário");
  await lib.setPrivacy(db, "ana", hidden, "escondido");
  await reads.saveReview(db, "ana", read, { answers: { geral: 5 }, comment: "" });
  await reads.startReading(db, "ana", now);
  await setWish(db, "ana", { title: "1984", author: "", coverUrl: null }, true);

  const names = (books: { title: string }[]) => books.map((b) => b.title);
  const seen = (await getProfile(db, "bia", "ana"))!;
  expect([names(seen.reading), names(seen.books.read), names(seen.books.wants), names(seen.books.has)]).toEqual([["Iracema"], ["Duna"], ["1984"], ["Duna"]]);
  expect(seen).toMatchObject({ isMe: false, isFriend: false, email: null, families: ["Silva"], average: 100, genres: ["Ficção científica"] });
  const friend = (await getProfile(db, "caio", "ana"))!;
  expect(friend).toMatchObject({ isFriend: true, email: null, house: null, families: [] });
  expect(JSON.stringify(friend)).not.toMatch(/Diário|bia|example\.com|Silva/);
  expect(await getProfile(db, "ana", "ana")).toMatchObject({ isMe: true, email: "ana@example.com" });
  expect(names((await getProfile(db, "ana", "ana"))!.books.has)).toContain("Diário");
  // A bia e o caio não se conhecem, e a duda não conhece ninguém.
  expect(await getProfile(db, "caio", "bia")).toBeNull();
  expect(await getProfile(db, "duda", "ana")).toBeNull();
  expect(await getProfile(db, "ana", "nada")).toBeNull();
});

test("editar nome, frase e foto, e voltar para a foto da conta", async () => {
  const save = (photo?: Uint8Array | null, name = " Ana  Lima ") => saveProfile(db, "ana", { name, about: " Gosto de tudo ", photo });
  await expect(save(undefined, "  ")).rejects.toThrow("nome");
  await expect(save(new Uint8Array([1, 2, 3]))).rejects.toThrow("não funciona");
  expect(await save()).toEqual({ name: "Ana Lima", image: "https://lh3.googleusercontent.com/a" });
  expect(await getProfile(db, "bia", "ana")).toMatchObject({ name: "Ana Lima", about: "Gosto de tudo", ownPhoto: false });

  const first = (await save(jpeg(1))).image!;
  const second = (await save(jpeg(2))).image!;
  expect(await getProfilePhoto(db, first.split("/").pop()!)).toBeNull();
  expect([...(await getProfilePhoto(db, second.split("/").pop()!))!]).toEqual([...jpeg(2)]);
  expect(await getProfilePhoto(db, "x")).toBeNull();
  await save();
  expect(await image("ana")).toBe(second);
  await save(null);
  expect(await image("ana")).toBe("https://lh3.googleusercontent.com/a");
  await save(null);
  expect(await image("ana")).toBeNull();
});

test("personagem vira a foto, e tirar devolve a da conta", async () => {
  const save = (input: { photo?: Uint8Array | null; character?: string }) => saveProfile(db, "ana", { name: "Ana", about: "", ...input });
  // Quem escolheu um dos primeiros desenhos continua com ele.
  await db.update(schema.user).set({ image: "/personagens/capivara.svg" }).where(eq(schema.user.id, "ana"));
  await save({});
  expect([await image("ana"), existsSync("public/personagens/capivara.svg")]).toEqual(["/personagens/capivara.svg", true]);
  await db.update(schema.user).set({ image: "https://lh3.googleusercontent.com/a" }).where(eq(schema.user.id, "ana"));
  await expect(save({ character: "../x" })).rejects.toThrow("personagem");
  const photo = (await save({ photo: jpeg(1) })).image!;
  expect((await save({ character: "doido-coruja" })).image).toBe("/personagens/doido-coruja.svg");
  expect(await getProfilePhoto(db, photo.split("/").pop()!)).toBeNull();
  expect(await getProfile(db, "bia", "ana")).toMatchObject({ image: "/personagens/doido-coruja.svg", ownPhoto: true });
  await save({});
  expect(await image("ana")).toBe("/personagens/doido-coruja.svg");
  expect((await save({ character: "doido-gato" })).image).toBe("/personagens/doido-gato.svg");
  expect((await save({ photo: null })).image).toBe("https://lh3.googleusercontent.com/a");
  // Direto do Google para o personagem, e daí para uma foto.
  await save({ character: "doido-pato" });
  await save({ photo: jpeg(2) });
  expect((await save({ photo: null })).image).toBe("https://lh3.googleusercontent.com/a");
  for (const c of CHARACTERS) expect(existsSync(`public${characterUrl(c.id)}`), c.id).toBe(true);
});

test("a leitura bíblica fica separada das outras", async () => {
  const now = today();
  const bible = await add("ana", "Bíblia Sagrada");
  const novel = await add("ana", "Duna");
  const log = (day: string, bookId: string | null, minutes: number) => db.insert(schema.checkin).values({ id: crypto.randomUUID(), userId: "ana", bookId, day, minutes });
  await log(now, novel, 20);
  await log(now, novel, 10);
  await log(now, bible, 5);
  await log(addDays(now, -1), null, 15);
  await setDayCheckin(db, "ana", { source: "biblia", day: now, chapters: 3, note: "Gênesis 1 a 3" });
  await setDayCheckin(db, "ana", { source: "biblia", day: addDays(now, -2), chapters: 1, note: "" });
  await setDayCheckin(db, "ana", { source: "plano:x", day: addDays(now, -3), chapters: 1, note: "" });

  const seen = await getActivity(db, "bia", "ana");
  const byDay = (days: { day: string }[]) => [...days].sort((a, b) => b.day.localeCompare(a.day));
  expect(byDay(seen.days.bible)).toMatchObject([{ day: now, minutes: 5, chapters: 3 }, { day: addDays(now, -2), chapters: 1 }]);
  expect(byDay(seen.days.books)).toMatchObject([{ day: now, minutes: 30, chapters: 0 }, { day: addDays(now, -1), minutes: 15 }, { day: addDays(now, -3), chapters: 1 }]);
  expect(seen).toMatchObject({ streak: 4, best: 4, place: null });
  expect(seen.badges.map((b) => b.id)).toContain("sequencia");
  await db.insert(schema.checkin).values({ id: crypto.randomUUID(), userId: "bia", day: now, minutes: 5 });
  expect([(await getActivity(db, "bia", "ana")).place, (await getActivity(db, "bia", "bia")).place]).toEqual([1, 2]);

  expect(["Bíblia", "A Bíblia", "Bíblia Sagrada", "Bíblia de Estudo", "BÍBLIA - NVI", "Santa Bíblia"].map(isBible)).toEqual(Array(6).fill(true));
  expect(["A Bíblia do Churrasco", "Biblioteca", "Como ler a Bíblia", "Biblia do vinho"].map(isBible)).toEqual(Array(4).fill(false));
});

test("as resenhas aparecem no perfil só para quem já podia ver o livro", async () => {
  const [open, hidden] = [await add("ana", "Duna"), await add("ana", "Diário")];
  await saveEssay(db, "ana", open, { title: "Areia", body: "Gostei muito." });
  await saveEssay(db, "ana", hidden, { title: "Segredo", body: "Só meu." });
  await lib.setPrivacy(db, "ana", hidden, "escondido");
  const titles = async (viewer: string, isFriend = false) => (await getProfileEssays(db, viewer, { id: "ana", isFriend })).map((e) => [e.title, e.href]);
  expect((await titles("ana")).map(([t]) => t).sort()).toEqual(["Areia", "Segredo"]);
  expect(await titles("bia")).toEqual([["Areia", `/livro/${open}/resenhas/ana`]]);
  expect(await titles("caio", true)).toEqual([["Areia", `/amigos/ana#${open}`]]);
  expect(await titles("duda", true)).toEqual([]);
});
