import { eq, sql } from "drizzle-orm";
import { cache } from "react";
import type { Db } from "@/db";
import { bibleRead, readerProfile, roadmap } from "@/db/schema";
import { cleanThemes, GENRES } from "./genres";
import { clean } from "./library";
import { LOVED } from "./loved-books";
import { cleanPicks } from "./reader-traits";
import { PACES, SIZES, HABITS, type Answer } from "./reader-type";

// O que a pessoa contou sobre o seu jeito de ler. Só ela vê, e guia as sugestões.

export type TasteInput = { genres: string[]; themes: string[]; authors: string; pace: string; size: string; habit: string; loved: string[] | null; picks: string[] | null; christian: boolean | null };
export type Taste = Omit<TasteInput, "authors"> & { authors: string[] };

const MAX_AUTHORS = 5;
const known = (options: Answer[], value: string) => (options.some((o) => o.value === value) ? value : "");

/** Null enquanto a pessoa não passou pelas perguntas. Quem pulou tem tudo vazio. */
export const getTaste = cache(async (db: Db, userId: string): Promise<Taste | null> => {
  const [found] = await db.select().from(readerProfile).where(eq(readerProfile.userId, userId));
  if (!found) return null;
  const { genres, themes, authors, pace, size, habit, loved, picks, christian } = found;
  return { genres, themes, authors, pace, size, habit, loved, picks, christian };
});

/** A leitura bíblica aparece para quem marcou cristianismo. Quem não respondeu, mas já usa, continua vendo. */
export const showsBible = cache(async (db: Db, userId: string): Promise<boolean> => {
  const taste = await getTaste(db, userId);
  if (typeof taste?.christian === "boolean") return taste.christian;
  const [read, plan] = await Promise.all([
    db.select({ id: bibleRead.id }).from(bibleRead).where(eq(bibleRead.userId, userId)).limit(1),
    db.select({ id: roadmap.id }).from(roadmap).where(sql`${roadmap.userId} = ${userId} and cardinality(${roadmap.bible}) > 0`).limit(1),
  ]);
  return read.length + plan.length > 0;
});

/** Liga ou desliga a leitura bíblica, sem mexer nas outras respostas nem no que já foi marcado. */
export async function setChristian(db: Db, userId: string, christian: boolean) {
  await db.insert(readerProfile).values({ userId, christian }).onConflictDoUpdate({ target: readerProfile.userId, set: { christian } });
}

/** Só a etapa dos livros, para quem já tinha respondido o resto. Os gêneros dos livros novos entram junto. */
export async function saveLoved(db: Db, userId: string, chosen: string[]) {
  const before = await getTaste(db, userId);
  const loved = cleanLoved(chosen);
  const added = LOVED.filter((b) => loved.includes(b.id) && !before?.loved?.includes(b.id));
  const genres = GENRES.filter((g) => before?.genres.includes(g) || added.some((b) => b.genre === g));
  await db.insert(readerProfile).values({ userId, loved, genres }).onConflictDoUpdate({ target: readerProfile.userId, set: { loved, genres } });
}

/** Os palpites novos entram junto dos antigos. No mesmo duelo, vale o último. */
export async function savePicks(db: Db, userId: string, chosen: string[]) {
  const before = await getTaste(db, userId);
  const picks = cleanPicks([...(before?.picks ?? []), ...(Array.isArray(chosen) ? chosen : [])]);
  await db.insert(readerProfile).values({ userId, picks }).onConflictDoUpdate({ target: readerProfile.userId, set: { picks } });
}

const cleanLoved = (value: unknown) => LOVED.filter((b) => Array.isArray(value) && value.includes(b.id)).map((b) => b.id);

export async function saveTaste(db: Db, userId: string, input: TasteInput) {
  const list = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);
  const authors = String(input.authors ?? "").split(/[,;\n]/).map((a) => clean(a, 80)).filter((a) => a.length > 1);
  const values = {
    genres: GENRES.filter((g) => g !== "Outros" && list(input.genres).includes(g)),
    themes: cleanThemes(list(input.themes)),
    authors: authors.filter((a, i) => authors.findIndex((b) => b.toLowerCase() === a.toLowerCase()) === i).slice(0, MAX_AUTHORS),
    pace: known(PACES, input.pace),
    size: known(SIZES, input.size),
    habit: known(HABITS, input.habit),
    loved: cleanLoved(input.loved),
    ...(Array.isArray(input.picks) && { picks: cleanPicks(input.picks) }),
    ...(typeof input.christian === "boolean" && { christian: input.christian }),
    updatedAt: new Date(),
  };
  await db.insert(readerProfile).values({ userId, ...values }).onConflictDoUpdate({ target: readerProfile.userId, set: values });
}
