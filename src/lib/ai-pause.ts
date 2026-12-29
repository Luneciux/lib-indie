import { eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { aiPause, aiQuota } from "@/db/schema";
import { AiLimitError, lastQuota, type AiKind } from "./ai";

// Quando o limite grátis acaba, todo mundo fica sabendo antes de tentar, e o app não insiste no Groq.

/** Até quando a IA está parada para o que preciso, ou null se ela está livre. */
export async function pausedUntil(db: Db, kinds: AiKind[]): Promise<Date | null> {
  const rows = await db.select().from(aiPause).where(inArray(aiPause.kind, kinds));
  const last = Math.max(0, ...rows.map((r) => r.until.getTime()));
  return last > Date.now() ? new Date(last) : null;
}

export async function rememberPause(db: Db, { kind, until }: AiLimitError) {
  await db.insert(aiPause).values({ kind, until }).onConflictDoUpdate({ target: aiPause.kind, set: { until } });
}

/** Guarda para o painel quantos pedidos grátis restam. */
export async function rememberQuota(db: Db) {
  const rows = Object.entries(lastQuota).map(([kind, q]) => ({ kind: kind as AiKind, ...q, at: new Date() }));
  if (!rows.length) return;
  await db
    .insert(aiQuota)
    .values(rows)
    .onConflictDoUpdate({ target: aiQuota.kind, set: { remaining: sql`excluded.remaining`, limit: sql`excluded."limit"`, at: sql`excluded.at` } });
}

export const limitResponse = (until: Date) => Response.json({ until: until.toISOString() }, { status: 429 });

/** Perto do fim do limite do dia, os quizzes de capítulo esperam, para sobrar para as avaliações e resenhas. */
export async function nearLimit(db: Db) {
  const [left] = await db.select().from(aiQuota).where(eq(aiQuota.kind, "texto"));
  return left !== undefined && left.remaining < left.limit * 0.25 && left.at.getTime() > Date.now() - 3_600_000;
}
