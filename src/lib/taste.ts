import { eq } from "drizzle-orm";
import { cache } from "react";
import type { Db } from "@/db";
import { readerProfile } from "@/db/schema";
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

/** Deixa o perfil em branco para depois, sem passar pelas perguntas. Quem já respondeu não perde nada. */
export async function skipTaste(db: Db, userId: string) {
  await db.insert(readerProfile).values({ userId }).onConflictDoNothing();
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
