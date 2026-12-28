import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

/** Serve tanto para o Postgres real quanto para o PGlite dos testes. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const cache = globalThis as unknown as { __db?: Db };

export const isConfigured = () =>
  Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);

export function getDb(): Db {
  if (!cache.__db) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
    attachDatabasePool(pool);
    cache.__db = drizzle(pool, { schema }) as unknown as Db;
  }
  return cache.__db;
}
