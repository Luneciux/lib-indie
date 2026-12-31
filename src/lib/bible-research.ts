import { createHash, randomBytes } from "node:crypto";
import { and, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { bibleResearch, book } from "@/db/schema";
import { isBible } from "./bible";
import { readLinks, wrongIn } from "./bible-links";
import { bibleLinks, type Researched } from "./bible-shelf";
import { groupWorks, sameAuthor, titleKey } from "./title";

// O app não pesquisa nada nem fala com nenhuma IA. Uma vez por dia, uma rotina do GitHub (livros-novos.yml) pergunta se entrou livro novo e, só nesse caso, aciona a tarefa que pesquisa fora daqui e devolve as relações.

/** Os livros de antes já foram pesquisados de uma vez e estão em bible-links.ts. */
const SINCE = new Date("2026-12-31T15:00:00Z");
/** Um pedido por dia, com folga para a hora em que a rotina roda. */
const PAUSE = 20 * 3_600_000;
const TICKET_LIFE = 24 * 3_600_000;
export const MOST = 30;
/** Pesquisa que falhou é pedida de novo no dia seguinte, até este tanto. */
const TRIES = 3;

type Work = { title: string; author: string };
export type Asked = { ticket: string; books: { key: string; title: string; author: string }[] };

export const researchKey = (w: Work) => `${titleKey(w.title)}:${titleKey(w.author)}`;
const hash = (ticket: string) => createHash("sha256").update(ticket).digest("hex");
/** Sem autor em um dos dois não dá para saber se é a mesma obra, porque há títulos comuns. */
const same = (a: Work, b: Work) =>
  researchKey(a) === researchKey(b) || (titleKey(a.title) === titleKey(b.title) && Boolean(titleKey(a.author) && titleKey(b.author)) && sameAuthor(a.author, b.author));

/** As relações que a pesquisa já achou, para bibleLinks e relatedBooks. */
export async function researchedLinks(db: Db): Promise<Researched> {
  const rows = await db.select().from(bibleResearch).where(and(isNotNull(bibleResearch.foundAt), sql`${bibleResearch.direct} || ${bibleResearch.theme} <> ''`));
  return (work) => {
    const row = rows.find((r) => same(r, work));
    return row ? [...readLinks(row.direct, true), ...readLinks(row.theme, false)] : null;
  };
}

/** Os livros novos que ninguém pesquisou. Os escondidos ficam de fora, porque o título sai do app. */
async function missing(db: Pick<Db, "select">): Promise<Work[]> {
  const [books, rows] = await Promise.all([
    db
      .select({ title: book.title, author: book.author, genre: book.genre, themes: book.themes })
      .from(book)
      .where(and(gte(book.createdAt, SINCE), isNull(book.removedAt), eq(book.houseOnly, false), sql`${book.privacy} <> 'escondido'`))
      .orderBy(book.createdAt),
    db.select().from(bibleResearch),
  ]);
  const settled = rows.filter((r) => r.foundAt || r.tries >= TRIES);
  return groupWorks(books)
    .map(([first]) => first!)
    .filter((b) => titleKey(b.title) && !isBible(b.title) && !bibleLinks(b).length && !settled.some((r) => same(r, b)));
}

/** Separa os livros novos e cria a senha que deixa responder só por eles. null: não há livro novo, ou já houve pedido hoje. */
export async function prepare(db: Db, now = new Date()): Promise<Asked | null> {
  return db.transaction(async (tx) => {
    // Duas chamadas juntas não podem pedir duas vezes.
    await tx.execute(sql`select pg_advisory_xact_lock(727002)`);
    const recent = await tx.select({ key: bibleResearch.key }).from(bibleResearch).where(gte(bibleResearch.askedAt, new Date(now.getTime() - PAUSE))).limit(1);
    if (recent.length) return null;
    const books = (await missing(tx)).slice(0, MOST).map(({ title, author }) => ({ key: researchKey({ title, author }), title: title.slice(0, 200), author: author.slice(0, 200) }));
    if (!books.length) return null;
    const ticket = randomBytes(24).toString("base64url");
    await tx
      .insert(bibleResearch)
      .values(books.map((b) => ({ ...b, ticket: hash(ticket), askedAt: now })))
      .onConflictDoUpdate({ target: bibleResearch.key, set: { ticket: hash(ticket), askedAt: now, tries: sql`${bibleResearch.tries} + 1` } });
    return { ticket, books };
  });
}

/** A tarefa não chegou a ser acionada: o pedido não conta, e a próxima vez tenta de novo. */
export async function giveBack(db: Db, ticket: string) {
  const mine = eq(bibleResearch.ticket, hash(ticket));
  await db.delete(bibleResearch).where(and(mine, eq(bibleResearch.tries, 1)));
  await db.update(bibleResearch).set({ tries: sql`${bibleResearch.tries} - 1`, askedAt: SINCE }).where(mine);
}

export type Answer = { key: string; direct: string; theme: string };

/** Guarda a resposta. Vazio nos dois quer dizer que o livro não tem relação. null: senha errada ou vencida. */
export async function saveAnswers(db: Db, ticket: string, answers: Answer[], now = new Date()): Promise<{ saved: string[]; wrong: { key: string; why: string }[] } | null> {
  const mine = and(eq(bibleResearch.ticket, hash(ticket)), gte(bibleResearch.askedAt, new Date(now.getTime() - TICKET_LIFE)));
  const asked = new Set((await db.select({ key: bibleResearch.key }).from(bibleResearch).where(mine)).map((r) => r.key));
  if (!asked.size) return null;
  const saved: string[] = [];
  const wrong: { key: string; why: string }[] = [];
  for (const { key, direct, theme } of answers) {
    const bad = [...wrongIn(direct), ...wrongIn(theme)];
    if (!asked.has(key)) wrong.push({ key, why: "não estava no pedido" });
    else if (bad.length) wrong.push({ key, why: `não existe: ${bad.join(", ")}` });
    else {
      await db.update(bibleResearch).set({ direct, theme, foundAt: now }).where(and(mine, inArray(bibleResearch.key, [key])));
      saved.push(key);
    }
  }
  return { saved, wrong };
}
