import { inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { aiPause } from "@/db/schema";
import { AiLimitError, type AiKind } from "./ai";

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

export const limitResponse = (until: Date) => Response.json({ until: until.toISOString() }, { status: 429 });
