import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { existsSync } from "node:fs";
import { ACCOUNT_PHOTO, CHARACTERS, characterUrl, PLAIN } from "@/lib/characters";
import { setDayCheckin } from "@/lib/checkins";
import { addDays, today } from "@/lib/dates";
import { setJointBooks } from "@/lib/house-owner";
import { getLoanNotices, getMyRequests, getQueue, joinQueue } from "@/lib/lending";
import { getFriendBooks } from "@/lib/friends";
import { saveEssay } from "@/lib/essays";
import { getPersonPhoto, setPersonFace } from "@/lib/person-photo";
import { getProfile, getProfileEssays, getProfilePhoto, saveProfile } from "@/lib/profile";
import { isBible } from "@/lib/bible";
import { getActivity } from "@/lib/profile-activity";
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
  for (const c of CHARACTERS) for (const id of [c.id, PLAIN + c.id]) expect(existsSync(`public${characterUrl(id)}`), id).toBe(true);
  // A foto do Google volta em um toque, mesmo depois de ficar sem foto nenhuma.
  const google = "https://lh3.googleusercontent.com/a";
  expect((await save({ character: PLAIN + "doido-gato" })).image).toBe("/personagens/pb-doido-gato.svg");
  expect([(await getProfile(db, "ana", "ana"))!.accountPhoto, (await getProfile(db, "bia", "ana"))!.accountPhoto]).toEqual([google, null]);
  expect((await save({ character: ACCOUNT_PHOTO })).image).toBe(google);
  expect((await save({ photo: null })).image).toBeNull();
  expect((await getProfile(db, "ana", "ana"))!.accountPhoto).toBe(google);
  expect((await save({ character: ACCOUNT_PHOTO })).image).toBe(google);
  await expect(saveProfile(db, "bia", { name: "Bia", about: "", character: ACCOUNT_PHOTO })).rejects.toThrow("Google");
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

  const seen = await getActivity(db, "ana");
  const byDay = (days: { day: string }[]) => [...days].sort((a, b) => b.day.localeCompare(a.day));
  expect(byDay(seen.days.bible)).toMatchObject([{ day: now, minutes: 5, chapters: 3 }, { day: addDays(now, -2), chapters: 1 }]);
  expect(byDay(seen.days.books)).toMatchObject([{ day: now, minutes: 30, chapters: 0 }, { day: addDays(now, -1), minutes: 15 }, { day: addDays(now, -3), chapters: 1 }]);
  expect(seen).toMatchObject({ streak: 4, best: 4 });
  expect(seen.badges.map((b) => b.id)).toContain("sequencia");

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

test("em casa com livros de todos, cada morador aparece com a mesma estante", async () => {
  await lib.setMyHouse(db, "ana", "", { name: "Casa Azul", address: "" });
  await lib.acceptHouseLink(db, "bia", await lib.createInvite(db, "ana", "casa"));
  await add("ana", "Duna");
  await add("ana", "Emma");
  const hers = await add("bia", "Iracema");
  await add("bia", "Duna");
  const secret = await add("ana", "Diário");
  await lib.setPrivacy(db, "ana", secret, "escondido");
  const has = async (viewer: string, id: string) => (await getProfile(db, viewer, id))!.books.has.map((b) => b.title).sort();
  expect([await has("ana", "ana"), await has("ana", "bia"), await has("caio", "ana")]).toEqual([["Diário", "Duna", "Emma"], ["Duna", "Iracema"], ["Duna", "Emma"]]);
  await expect(joinQueue(db, "caio", hers)).rejects.toThrow("não encontrado");

  await setJointBooks(db, "ana", true);
  const all = ["Duna", "Emma", "Iracema"];
  // O escondido não aparece nem para quem escondeu, senão os números não bateriam.
  for (const [viewer, id] of [["ana", "ana"], ["ana", "bia"], ["bia", "ana"], ["bia", "bia"], ["caio", "ana"]] as const) expect(await has(viewer, id)).toEqual(all);
  expect((await getProfile(db, "ana", "bia"))!.books.read).toEqual([]);

  // O amigo da ana pede o livro da bia, as duas sabem, e ele só fica sabendo da ana.
  await joinQueue(db, "caio", hers);
  expect(await getMyRequests(db, "caio")).toEqual([hers]);
  for (const id of ["ana", "bia"]) expect((await getLoanNotices(db, id)).wanted).toMatchObject([{ id: hers, first: "caio" }]);
  expect((await getQueue(db, { id: hers, ownerId: "bia" })).map((q) => q.id)).toEqual(["caio"]);
  const { turns } = await getLoanNotices(db, "caio");
  expect(turns).toMatchObject([{ id: hers, ownerName: "ana", friend: true }]);
  expect(JSON.stringify([turns, await getFriendBooks(db, "caio"), await getProfile(db, "caio", "ana")])).not.toMatch(/bia|Casa Azul|Diário/);

  await db.update(schema.book).set({ houseOnly: true }).where(eq(schema.book.id, hers));
  expect(await has("caio", "ana")).toEqual(["Duna", "Emma"]);
  expect(await has("bia", "ana")).toEqual(all);
});

test("foto ou personagem em quem não tem conta, só para quem vê a pessoa", async () => {
  const [silva] = await lib.getFamilies(db, "ana");
  const vo = await lib.addPerson(db, "ana", { name: "Vó", inFamily: true, familyId: silva!.id });
  const face = async () => (await lib.getPeople(db, "bia")).find((p) => p.id === vo)!.image;
  const open = async (viewer: string, url: string) => (await getPersonPhoto(db, viewer, url.split("/").pop()!))?.[3];
  await setPersonFace(db, "ana", vo, { photo: jpeg(1) });
  const first = (await face())!;
  // A bia é da família. O caio é só amigo, e a duda não conhece ninguém.
  expect([await open("ana", first), await open("bia", first), await open("caio", first), await open("duda", first)]).toEqual([1, 1, undefined, undefined]);
  await expect(setPersonFace(db, "caio", vo, { photo: null })).rejects.toThrow("não encontrada");
  await expect(setPersonFace(db, "ana", vo, { photo: new Uint8Array([1, 2, 3]) })).rejects.toThrow("não funciona");
  await expect(setPersonFace(db, "ana", vo, { character: "../x" })).rejects.toThrow("personagem");

  // Editar os outros dados não mexe na foto, e trocar apaga a antiga.
  await lib.updatePerson(db, "bia", vo, { name: "Vó Lia", inFamily: true });
  await setPersonFace(db, "bia", vo, {});
  expect(await face()).toBe(first);
  await setPersonFace(db, "bia", vo, { photo: jpeg(2) });
  const second = (await face())!;
  expect([await open("ana", first), await open("ana", second)]).toEqual([undefined, 2]);
  expect((await lib.getBorrowers(db, "ana", ["ana"])).flatMap((g) => g.options).find((o) => o.name === "Vó Lia")!.image).toBe(second);
  await setPersonFace(db, "ana", vo, { character: "doido-gato" });
  expect([await face(), await open("ana", second)]).toEqual(["/personagens/doido-gato.svg", undefined]);
  await setPersonFace(db, "ana", vo, { photo: null });
  expect(await face()).toBeNull();
  await setPersonFace(db, "ana", vo, { photo: jpeg(3) });
  await lib.deletePerson(db, "ana", vo);
  expect(await db.select().from(schema.personPhoto)).toEqual([]);
});
