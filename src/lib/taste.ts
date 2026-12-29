import { eq } from "drizzle-orm";
import { cache } from "react";
import type { Db } from "@/db";
import { readerProfile } from "@/db/schema";
import { cleanThemes, GENRES } from "./genres";
import { clean } from "./library";
import { PACES, SIZES, HABITS, type Answer } from "./reader-type";

// O que a pessoa contou sobre o seu jeito de ler. Só ela vê, e guia as sugestões.

export type TasteInput = { genres: string[]; themes: string[]; authors: string; pace: string; size: string; habit: string };
export type Taste = Omit<TasteInput, "authors"> & { authors: string[] };

const MAX_AUTHORS = 5;
const known = (options: Answer[], value: string) => (options.some((o) => o.value === value) ? value : "");

/** Null enquanto a pessoa não passou pelas perguntas. Quem pulou tem tudo vazio. */
export const getTaste = cache(async (db: Db, userId: string): Promise<Taste | null> => {
  const [found] = await db.select().from(readerProfile).where(eq(readerProfile.userId, userId));
  if (!found) return null;
  const { genres, themes, authors, pace, size, habit } = found;
  return { genres, themes, authors, pace, size, habit };
});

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
    updatedAt: new Date(),
  };
  await db.insert(readerProfile).values({ userId, ...values }).onConflictDoUpdate({ target: readerProfile.userId, set: values });
}
