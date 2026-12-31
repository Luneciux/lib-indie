import { and, asc, count, desc, eq, gte, isNull, max, notInArray, sql, type AnyColumn } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { book, bookQueue, bookShare, checkin, demoAccount, essay, family, list, loan, pageTiming, reading, review, session, user, visit, wish } from "@/db/schema";
import { lastDays, today } from "./dates";

/** Espaço do banco no plano grátis do Neon: 1 GB por projeto, conferido em dezembro de 2026. */
export const FREE_SPACE = 1024 * 1024 * 1024;

const demo = (db: Db) => db.select({ id: demoAccount.userId }).from(demoAccount);

/** Quem cuida do app: o e-mail em ADMIN_EMAIL ou, sem ele, a conta mais antiga. */
export async function isAdmin(db: Db, userId: string) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const [admin] = await db
    .select({ id: user.id })
    .from(user)
    .where(email ? eq(sql`lower(${user.email})`, email) : notInArray(user.id, demo(db)))
    .orderBy(asc(user.createdAt), asc(user.id))
    .limit(1);
  return admin?.id === userId;
}

/** Anota que a pessoa abriu o app hoje. */
export async function recordVisit(db: Db, userId: string) {
  const lastAt = new Date();
  await db
    .insert(visit)
    .values({ userId, day: today(), lastAt })
    .onConflictDoUpdate({ target: [visit.userId, visit.day], set: { lastAt } });
}

/** Os números do painel. Contas e livros de teste ficam de fora. */
export async function getUsage(db: Db) {
  const days = lastDays(30);
  const month = new Date(Date.now() - 30 * 86_400_000);
  const used = async (label: string, table: PgTable, who: AnyColumn, at: AnyColumn) => {
    const [row] = await db.select({ n: count() }).from(table).where(and(gte(at, month), notInArray(who, demo(db))));
    return { label, n: row!.n };
  };
  const [people, visits, books, lent, [families], features, size] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, image: user.image, createdAt: user.createdAt, entered: max(session.updatedAt) })
      .from(user)
      .leftJoin(session, eq(session.userId, user.id))
      .where(notInArray(user.id, demo(db)))
      .groupBy(user.id)
      .orderBy(asc(user.createdAt)),
    db
      .select({ userId: visit.userId, day: visit.day, lastAt: visit.lastAt })
      .from(visit)
      .where(and(gte(visit.day, days[0]!), notInArray(visit.userId, demo(db))))
      .orderBy(desc(visit.lastAt)),
    db.select({ ownerId: book.ownerId, n: count() }).from(book).where(and(isNull(book.removedAt), notInArray(book.ownerId, demo(db)))).groupBy(book.ownerId),
    db
      .select({ n: count() })
      .from(loan)
      .innerJoin(book, eq(book.id, loan.bookId))
      .where(and(isNull(loan.returnedAt), notInArray(book.ownerId, demo(db)))),
    db
      .select({ n: count() })
      .from(family)
      .where(sql`exists (select 1 from family_member m where m.family_id = ${family.id} and m.user_id not in ${demo(db)})`),
    Promise.all([
      used("Livros adicionados", book, book.ownerId, book.createdAt),
      db
        .select({ n: count() })
        .from(loan)
        .innerJoin(book, eq(book.id, loan.bookId))
        .where(and(gte(loan.lentAt, month), notInArray(book.ownerId, demo(db))))
        .then(([row]) => ({ label: "Empréstimos", n: row!.n })),
      used("Leituras começadas", reading, reading.userId, reading.startedAt),
      used("Check-ins de leitura", checkin, checkin.userId, checkin.createdAt),
      used("Páginas cronometradas", pageTiming, pageTiming.userId, pageTiming.createdAt),
      used("Avaliações", review, review.userId, review.updatedAt),
      used("Resenhas", essay, essay.userId, essay.createdAt),
      used("Salvos em Quero ler", wish, wish.userId, wish.createdAt),
      used("Entradas em filas", bookQueue, bookQueue.userId, bookQueue.createdAt),
      used("Listas criadas", list, list.ownerId, list.createdAt),
      used("Links de recomendação", bookShare, bookShare.userId, bookShare.createdAt),
    ]),
    db.execute(sql`select pg_database_size(current_database())::float8 as bytes`) as unknown as Promise<{ rows: { bytes: number }[] }>,
  ]);

  const owned = new Map(books.map((b) => [b.ownerId, b.n]));
  const week = days.slice(-7)[0]!;
  return {
    accounts: people.length,
    active: new Set(visits.filter((v) => v.day >= week).map((v) => v.userId)).size,
    books: books.reduce((sum, b) => sum + b.n, 0),
    lent: lent[0]!.n,
    families: families!.n,
    daily: days.slice(-14).map((day) => ({ day, n: visits.filter((v) => v.day === day).length })),
    features: features.sort((a, b) => b.n - a.n),
    bytes: size.rows[0]!.bytes,
    people: people
      .map((p) => {
        const mine = visits.filter((v) => v.userId === p.id);
        return { id: p.id, name: p.name, image: p.image, days: mine.length, books: owned.get(p.id) ?? 0, last: mine[0]?.lastAt ?? p.entered ?? p.createdAt };
      })
      .sort((a, b) => b.last.getTime() - a.last.getTime()),
  };
}
