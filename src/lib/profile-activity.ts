import { and, eq, gte } from "drizzle-orm";
import type { Db } from "@/db";
import { book, checkin } from "@/db/schema";
import { badgesOf, levelOf, POINTS } from "./badges";
import { getStats, ofBible, type ReadDay } from "./checkins";
import { addDays, today } from "./dates";

// O que a pessoa andou lendo, para o perfil dela. Quem chama confere se quem pede pode ver a pessoa.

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
    const kind = days[ofBible({ id, userId, day: r.day }, title) ? "bible" : "books"];
    const sum = kind.get(r.day);
    kind.set(r.day, sum ? { day: r.day, minutes: sum.minutes + r.minutes, pages: sum.pages + r.pages, chapters: sum.chapters + r.chapters, goalMet: sum.goalMet || r.goalMet } : r);
  }
  return { bible: [...days.bible.values()], books: [...days.books.values()] };
}

/** Nível, sequência, badges e quadradinhos. As badges de empréstimo só vão para a família, que já vê os empréstimos. */
export async function getActivity(db: Db, id: string, { family = true } = {}) {
  const now = today();
  const [stats, days] = await Promise.all([
    getStats(db, id),
    getDaysByKind(db, id, addDays(now, -370)),
  ]);
  const badges = badgesOf(stats).filter((b) => family || !b.loans);
  const [day, goal, chapter] = [stats.days * POINTS.day, stats.goals * POINTS.goal, stats.chapters * POINTS.chapter];
  return {
    today: now,
    level: levelOf(stats.points),
    points: stats.points,
    /** De onde veio o XP. */
    xp: [
      { label: "Dia lido", each: POINTS.day, sum: day },
      { label: "Meta do dia batida", each: POINTS.goal, sum: goal },
      { label: "Capítulo marcado", each: POINTS.chapter, sum: chapter },
      { label: "Livro terminado", each: POINTS.book, sum: stats.points - day - goal - chapter },
    ],
    streak: stats.streak,
    best: stats.best,
    challenges: stats.challenges,
    wins: stats.wins,
    days,
    badges: badges.filter((b) => b.level).sort((a, b) => b.level - a.level),
    /** As que ainda não começou. */
    toWin: badges.filter((b) => b.now === 0),
    /** Começou, mas falta para a primeira. */
    started: badges.filter((b) => b.now > 0 && !b.level),
    won: badges.reduce((n, b) => n + b.level, 0),
  };
}
