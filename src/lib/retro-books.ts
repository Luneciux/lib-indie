import { and, eq, isNotNull } from "drizzle-orm";
import type { Db } from "@/db";
import { reading, review } from "@/db/schema";
import { getShelf } from "./library";
import type { RetroBook } from "./retro";
import { groupWorks } from "./title";

const monthOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
export const thisMonth = () => monthOf(new Date());

/** O que já li, uma vez por obra. Quem avaliou leu: sem leitura marcada, vale o dia da avaliação. */
export async function getRetroBooks(db: Db, userId: string): Promise<RetroBook[]> {
  const [shelf, readings, reviews] = await Promise.all([
    getShelf(db, userId),
    db.select({ bookId: reading.bookId, at: reading.finishedAt }).from(reading).where(and(eq(reading.userId, userId), isNotNull(reading.finishedAt))),
    db.select({ bookId: review.bookId, score: review.score, at: review.updatedAt }).from(review).where(eq(review.userId, userId)),
  ]);
  return groupWorks(shelf).flatMap((copies) => {
    const mine = (r: { bookId: string }) => copies.some((c) => c.id === r.bookId);
    const rated = reviews.find(mine);
    const done = readings.filter(mine).map((r) => r.at!);
    const dates = done.length ? done : rated ? [rated.at] : [];
    if (!dates.length) return [];
    const { id, title, author } = copies[0]!;
    // A capa do Google passa pelo app a partir do livro, então o id tem de ser o do dono da capa.
    const covered = copies.find((c) => c.coverUrl);
    return {
      id: covered?.id ?? id,
      title,
      author,
      coverUrl: covered?.coverUrl ?? null,
      genre: copies.find((c) => c.genre)?.genre ?? "",
      score: rated?.score ?? null,
      months: [...new Set(dates.map(monthOf))],
      hidden: copies.some((c) => c.privacy === "escondido" || c.houseOnly),
    };
  });
}
