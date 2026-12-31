import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { pageTiming, roadmap, roadmapBook } from "@/db/schema";
import type { bookInfo } from "./book-info";
import { pagesKey, searchPages, storedPages, type Pages } from "./book-pages";
import { saveCheckin } from "./checkins";
import { getBook, isUuid, UserError } from "./library";
import { MAX_LAPS, PAGE_CAP, type Pace } from "./page-clock";
import { getCopies } from "./reading";
import { sameWork } from "./title";

// Quanto tempo a pessoa leva em uma página, medido por ela, e quanto isso dá no livro inteiro. Só ela vê.

type Target = { id: string; title: string; author: string; isbn: string | null };
const MOST_PAGES = 9999;

export type PaceInput = { id: string; bookId: string; seconds: number; pages: number; /** Quantas páginas o livro tem. 0: não disse. */ bookPages: number; /** Conta também como leitura de hoje. */ checkin: boolean };

const sums = { seconds: sql<number>`coalesce(sum(${pageTiming.seconds}), 0)`.mapWith(Number), pages: sql<number>`coalesce(sum(${pageTiming.pages}), 0)`.mapWith(Number) };
const some = (pace: Pace | undefined): Pace | null => (pace?.pages ? pace : null);

/** A média da pessoa em tudo o que ela já cronometrou. */
export const getMyPace = async (db: Db, userId: string) => some((await db.select(sums).from(pageTiming).where(eq(pageTiming.userId, userId)))[0]);

/** O exemplar pode não ter ISBN e outro igual ter. */
const workOf = (target: Target, copies: { isbn: string | null }[]) => ({ title: target.title, author: target.author, isbn: target.isbn ?? copies.find((c) => c.isbn)?.isbn ?? null });

/** O que a pessoa disse vale mais que os catálogos: primeiro aqui, depois nos planos. */
async function ownPages(db: Db, userId: string, target: Target, ids: string[]): Promise<Pages | null> {
  const [said] = await db
    .select({ n: pageTiming.bookPages })
    .from(pageTiming)
    .where(and(eq(pageTiming.userId, userId), inArray(pageTiming.bookId, ids), isNotNull(pageTiming.bookPages)))
    .orderBy(desc(pageTiming.createdAt))
    .limit(1);
  if (said) return { count: said.n!, exact: true };
  const planned = await db
    .select({ title: roadmapBook.title, author: roadmapBook.author, pages: roadmapBook.pages })
    .from(roadmapBook)
    .innerJoin(roadmap, eq(roadmap.id, roadmapBook.roadmapId))
    .where(and(eq(roadmap.userId, userId), eq(roadmapBook.pagesFrom, "minha"), isNotNull(roadmapBook.pages)));
  const found = planned.find((p) => sameWork(p, target));
  return found ? { count: found.pages!, exact: true } : null;
}

/** O ritmo da pessoa neste livro. Sem medida nele, vale a média dos outros. pages undefined: falta perguntar aos catálogos. */
export async function getBookPace(db: Db, userId: string, target: Target) {
  const copies = await getCopies(db, userId, target);
  const ids = [...new Set([target.id, ...copies.map((c) => c.id)])];
  const work = workOf(target, copies);
  const [[here], all, own, known] = await Promise.all([
    db.select(sums).from(pageTiming).where(and(eq(pageTiming.userId, userId), inArray(pageTiming.bookId, ids))),
    getMyPace(db, userId),
    ownPages(db, userId, target, ids),
    storedPages(db, [work]),
  ]);
  return { here: some(here), all, pages: own ?? known.get(pagesKey(work)) };
}
export type BookPace = Awaited<ReturnType<typeof getBookPace>>;

/** Quantas páginas o livro tem, perguntando aos catálogos se preciso. */
export async function findBookPages(db: Db, userId: string, bookId: string, info?: typeof bookInfo): Promise<Pages | null> {
  const target = await getBook(db, userId, bookId);
  if (!target) return null;
  const copies = await getCopies(db, userId, target);
  const own = await ownPages(db, userId, target, [target.id, ...copies.map((c) => c.id)]);
  if (own) return own;
  const work = workOf(target, copies);
  return (await searchPages(db, [work], info)).get(pagesKey(work)) ?? null;
}

const pageCount = (n: number) => {
  if (!Number.isInteger(n) || n < 1 || n > MOST_PAGES) throw new UserError(`O livro pode ter de 1 a ${MOST_PAGES} páginas.`);
  return n;
};

/** Salva o que a pessoa cronometrou. O mesmo id mandado de novo não conta duas vezes. */
export async function savePace(db: Db, userId: string, input: PaceInput) {
  if (!isUuid(input.id)) throw new UserError("Não deu para salvar. Recarregue a tela e tente de novo.");
  const { pages, seconds } = input;
  if (!Number.isInteger(pages) || pages < 1 || pages > MAX_LAPS || !Number.isInteger(seconds) || seconds < 1 || seconds > (pages * PAGE_CAP) / 1000) throw new UserError("Esse tempo não parece certo. Cronometre de novo.");
  const target = input.bookId ? await getBook(db, userId, input.bookId) : null;
  if (input.bookId && !target) throw new UserError("Livro não encontrado.");
  const bookPages = target && input.bookPages ? pageCount(input.bookPages) : null;
  // Antes do ritmo: se o dia já estiver cheio de check-ins, nada fica pela metade.
  const checkin = input.checkin ? await saveCheckin(db, userId, { id: input.id, bookId: input.bookId, minutes: Math.round(seconds / 60), pages, chapters: 0, note: "", yesterday: false, blocks: 0 }) : null;
  await db.insert(pageTiming).values({ id: input.id, userId, bookId: target?.id ?? null, seconds, pages, bookPages }).onConflictDoNothing();
  return { checkin };
}

/** Corrige quantas páginas o livro tem, em quem já cronometrou ele. */
export async function setBookPages(db: Db, userId: string, bookId: string, count: number) {
  const target = await getBook(db, userId, bookId);
  if (!target) throw new UserError("Livro não encontrado.");
  const ids = (await getCopies(db, userId, target)).map((c) => c.id);
  const done = await db
    .update(pageTiming)
    .set({ bookPages: pageCount(count) })
    .where(and(eq(pageTiming.userId, userId), inArray(pageTiming.bookId, [target.id, ...ids])))
    .returning({ id: pageTiming.id });
  if (!done.length) throw new UserError("Cronometre uma página deste livro primeiro.");
}
