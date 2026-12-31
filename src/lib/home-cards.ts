// O que chama a atenção na tela inicial: os cartões do carrossel e a pilha do ano.
import { and, eq, gte, inArray, isNotNull } from "drizzle-orm";
import type { Db } from "@/db";
import { review } from "@/db/schema";
import { chapterNames } from "./bible";
import { dayOf, today } from "./dates";
import { householdIds } from "./library";
import { formatScore, average } from "./review-score";
import type { PlanView } from "./roadmaps";
import type { ShelfItem } from "./shelf-filter";
import { groupWorks } from "./title";

export type CardBook = { id: string; title: string; author: string; coverUrl: string | null };
export type HomeCard =
  | { kind: "retro"; year: string; books: CardBook[] }
  | { kind: "hoje"; planId: string; plan: string; lines: string[]; more: number; done: number; total: number }
  | { kind: "sorteio"; books: CardBook[] }
  | { kind: "lembranca"; book: CardBook; top: string; text: string }
  | { kind: "favorito"; book: CardBook; score: string; month: string; family: boolean }
  | { kind: "ritmo"; bookId: string | null }
  | { kind: "sequencia"; days: number; today: boolean };

/** O que ainda falta ler hoje, do primeiro plano que tem algo. Some quando a pessoa marca tudo. */
export function todayCard(plans: PlanView[]): HomeCard | null {
  for (const p of plans) {
    if (p.today < p.startsOn) continue;
    const bible = p.passages
      ? p.passages.today.map((t) => ({ name: t.name, done: t.done }))
      : (p.bible?.today ?? []).map((c) => ({ name: chapterNames([c]), done: c.done }));
    const all = [...bible, ...(p.books?.portions ?? []).map((b) => ({ name: `${b.book.title}, até a página ${b.to}`, done: b.done }))];
    const left = all.filter((x) => !x.done);
    if (left.length) return { kind: "hoje", planId: p.id, plan: p.name, lines: left.slice(0, 3).map((x) => x.name), more: Math.max(0, left.length - 3), done: all.length - left.length, total: all.length };
  }
  return null;
}

/** Livros da estante que ainda não li, em ordem sorteada. O primeiro é o que sai. */
export function raffleCard(shelf: (CardBook & { read: boolean; reading: boolean })[], items: Pick<ShelfItem, "id" | "withWhom" | "withMe">[]): HomeCard | null {
  const away = new Set(items.filter((b) => b.withWhom && !b.withMe).map((b) => b.id));
  const pool = shelf.filter((b) => !b.read && !b.reading && b.coverUrl && !away.has(b.id));
  if (pool.length < 3) return null;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return { kind: "sorteio", books: pool.slice(0, 8).map(({ id, title, author, coverUrl }) => ({ id, title, author, coverUrl })) };
}

const monthName = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" });

/** A obra com a maior nota da casa e da família neste mês. No começo do mês, ainda vale a do mês passado. */
export async function favoriteCard(db: Db, userId: string, items: Pick<ShelfItem, "id" | "title" | "author" | "coverUrl" | "privacy">[], now = today()): Promise<HomeCard | null> {
  // O livro escondido só eu vejo, então não pode ser o favorito de todos.
  const seen = items.filter((b) => b.privacy !== "escondido");
  if (!seen.length) return null;
  const month = now.slice(0, 7);
  const before = new Date(Date.parse(`${month}-15T12:00:00Z`) - 30 * 86_400_000).toISOString().slice(0, 7);
  const people = await householdIds(db, userId);
  const rows = await db
    .select({ bookId: review.bookId, score: review.score, at: review.createdAt })
    .from(review)
    .where(and(inArray(review.userId, people), inArray(review.bookId, seen.map((b) => b.id)), isNotNull(review.score), gte(review.createdAt, new Date(`${before}-01T03:00:00Z`))));
  const works = groupWorks(seen);
  for (const m of [month, before]) {
    const best = works
      .map((copies) => ({ copies, score: average(rows.filter((r) => dayOf(r.at).startsWith(m) && copies.some((c) => c.id === r.bookId)).map((r) => r.score)) }))
      .filter((w) => w.score !== null && w.score >= 70)
      .sort((a, b) => b.score! - a.score!)[0];
    if (!best) continue;
    const { id, title, author, coverUrl } = best.copies.find((c) => c.coverUrl) ?? best.copies[0]!;
    return { kind: "favorito", book: { id, title, author, coverUrl }, score: formatScore(best.score!), month: monthName(m), family: people.length > 1 };
  }
  return null;
}

/** Um dia só não é sequência. */
export const streakCard = (week: { streak: number; today: boolean }): HomeCard | null => (week.streak > 1 ? { kind: "sequencia", days: week.streak, today: week.today } : null);

/** Cartão, capa, cartão, capa: os livros continuam sendo o principal. */
export function weave<A, B>(cards: A[], books: B[]): (A | B)[] {
  const out: (A | B)[] = [];
  for (let i = 0; i < Math.max(cards.length, books.length); i++) {
    if (i < cards.length) out.push(cards[i]!);
    if (i < books.length) out.push(books[i]!);
  }
  return out;
}

/** Um livro de 300 páginas tem perto de 2 cm. */
export const thickness = (pages: number) => Math.max(0.5, pages / 150);

const THINGS: [cm: number, name: string][] = [
  [9, "uma caneca"], [15, "uma nota de dinheiro"], [18, "um lápis novo"], [22, "uma bola de futebol"], [30, "uma régua"], [45, "um gato sentado"], [75, "uma mesa"], [100, "uma criança de quatro anos"], [170, "uma pessoa"], [210, "uma porta"], [440, "uma girafa"],
];

/** "quase uma régua", com a coisa mais próxima. Pilha baixa demais não se compara a nada. */
export function likeThing(cm: number) {
  const [size, name] = THINGS.reduce((best, t) => (Math.abs(t[0] - cm) < Math.abs(best[0] - cm) ? t : best));
  if (cm < 7) return null;
  return cm < size * 0.95 ? `quase ${name}` : cm > size * 1.05 ? `mais que ${name}` : `a altura de ${name}`;
}
