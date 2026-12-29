import { and, eq, gte } from "drizzle-orm";
import type { Db } from "@/db";
import { book, checkin } from "@/db/schema";
import { badgesOf, levelOf } from "./badges";
import { dayCheckinId, getCircle, getStats, scoresOf, type ReadDay } from "./checkins";
import { addDays, today } from "./dates";
import { rank } from "./ranking";

// O que a pessoa andou lendo, para o perfil dela. Quem chama confere se quem pede pode ver a pessoa.

/** A Bíblia da estante: "Bíblia Sagrada", "Bíblia de Estudo", "A Bíblia". Não "A Bíblia do Churrasco". */
export const isBible = (title: string) =>
  /^(a )?(santa )?biblia($|[ :,-]*( sagrada| santa| de | da mulher| catolica| evangelica| infantil| nvi| nvt| naa| ara| arc| acf| king| thompson| shedd| ave[ -]maria))/.test(
    title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim(),
  );

/** Os dias lidos desde um dia, com a leitura bíblica à parte das outras. */
export async function getDaysByKind(db: Db, userId: string, from: string) {
  const rows = await db
    .select({ id: checkin.id, day: checkin.day, minutes: checkin.minutes, pages: checkin.pages, chapters: checkin.chapters, goalMet: checkin.goalMet, title: book.title })
    .from(checkin)
    .leftJoin(book, eq(book.id, checkin.bookId))
    .where(and(eq(checkin.userId, userId), gte(checkin.day, from)));
  const days = { bible: new Map<string, ReadDay>(), books: new Map<string, ReadDay>() };
  for (const { id, title, ...r } of rows) {
    // Os capítulos marcados na página da Bíblia viram um check-in por dia, com id próprio.
    const kind = days[(title && isBible(title)) || id === dayCheckinId(userId, r.day, "biblia") ? "bible" : "books"];
    const sum = kind.get(r.day);
    kind.set(r.day, sum ? { day: r.day, minutes: sum.minutes + r.minutes, pages: sum.pages + r.pages, chapters: sum.chapters + r.chapters, goalMet: sum.goalMet || r.goalMet } : r);
  }
  return { bible: [...days.bible.values()], books: [...days.books.values()] };
}

/** Nível, sequência, badges, quadradinhos e o lugar no ranking do mês de quem está vendo. */
export async function getActivity(db: Db, viewerId: string, id: string) {
  const now = today();
  const [stats, days, scores] = await Promise.all([
    getStats(db, id),
    getDaysByKind(db, id, addDays(now, -370)),
    getCircle(db, viewerId).then((circle) => scoresOf(db, circle.map((p) => p.id), `${now.slice(0, 8)}01`, now)),
  ]);
  const placed = rank(scores, "pontos").filter((s) => s.points > 0);
  const badges = badgesOf(stats);
  return {
    today: now,
    level: levelOf(stats.points),
    points: stats.points,
    streak: stats.streak,
    best: stats.best,
    challenges: stats.challenges,
    wins: stats.wins,
    days,
    // Sozinho no mês, não é ranking.
    place: placed.length > 1 ? (placed.find((s) => s.id === id)?.place ?? null) : null,
    badges: badges.filter((b) => b.level).sort((a, b) => b.level - a.level),
    won: badges.reduce((n, b) => n + b.level, 0),
  };
}
