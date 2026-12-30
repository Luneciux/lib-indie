import { inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { bookPages } from "@/db/schema";
import { bookInfo } from "./book-info";
import { titleKey } from "./title";

// Quantas páginas cada livro tem, guardado uma vez para todo mundo: os catálogos são lentos e têm limite por dia.

type Work = { title: string; author: string; isbn?: string | null };
/** exact: é a contagem da edição da pessoa, achada pelo ISBN. */
export type Pages = { count: number; exact: boolean };

const MOST = 9999;
/** O que nenhum catálogo achou é procurado de novo depois disso. */
const TRY_AGAIN = 7 * 86_400_000;

/** Com ISBN, a edição. Sem ele, a obra. */
export const pagesKey = (work: Work) => (work.isbn ? `isbn:${work.isbn}` : `${titleKey(work.title)}:${titleKey(work.author)}`);

/** O que já se sabe. null: procurado há pouco, e ninguém sabe. Sem entrada: falta procurar. */
export async function storedPages(db: Db, works: Work[]): Promise<Map<string, Pages | null>> {
  const keys = [...new Set(works.map(pagesKey))];
  const rows = keys.length ? await db.select().from(bookPages).where(inArray(bookPages.key, keys)) : [];
  return new Map(
    rows
      .filter((r) => r.pages !== null || Date.now() - r.checkedAt.getTime() < TRY_AGAIN)
      .map((r) => [r.key, r.pages === null ? null : { count: r.pages, exact: r.exact }] as const),
  );
}

/** Pergunta aos catálogos, só pelo que ainda não se sabe, e guarda a resposta. */
export async function searchPages(db: Db, works: Work[], info: typeof bookInfo = bookInfo): Promise<Map<string, Pages | null>> {
  const known = await storedPages(db, works);
  const missing = new Map(works.map((w) => [pagesKey(w), w] as const).filter(([key]) => !known.has(key)));
  const found = await Promise.all(
    [...missing].map(async ([key, work]) => {
      const answer = await info(work).catch(() => null);
      const pages = answer?.pages && answer.pages.count <= MOST ? answer.pages : null;
      // Com um catálogo fora do ar, não achar não quer dizer que ninguém sabe, e o número da edição pode estar nele.
      const whole = answer !== null && answer.complete !== false;
      return { key, pages, sure: whole || Boolean(pages && (pages.exact || !work.isbn)) };
    }),
  );
  const rows = found.filter((f) => f.sure).map(({ key, pages }) => ({ key, pages: pages?.count ?? null, exact: pages?.exact ?? false }));
  if (rows.length)
    await db
      .insert(bookPages)
      .values(rows)
      .onConflictDoUpdate({ target: bookPages.key, set: { pages: sql`excluded.pages`, exact: sql`excluded.exact`, checkedAt: new Date() } });
  for (const { key, pages } of found) known.set(key, pages);
  return known;
}
