import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import { getProfile, getProfilePhoto, saveProfile } from "@/lib/profile";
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
