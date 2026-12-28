import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, expect, test, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { readShelfPhoto } from "@/lib/ai";
import { rememberQuota } from "@/lib/ai-pause";
import { today } from "@/lib/dates";
import * as lib from "@/lib/library";
import { getUsage, isAdmin, recordVisit } from "@/lib/usage";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("painel: só quem cuida do app abre, e os números não contam os dados de teste", async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  const db = pglite as unknown as Db;
  await db.insert(schema.user).values(
    ["robo", "ana", "bia"].map((id, i) => ({ id, name: id, email: `${id}@example.com`, createdAt: new Date(Date.now() - (9 - i) * 1000) })),
  );
  await db.insert(schema.demoAccount).values({ userId: "robo", forUserId: "ana" });

  expect(await Promise.all(["robo", "ana", "bia"].map((id) => isAdmin(db, id)))).toEqual([false, true, false]);
  vi.stubEnv("ADMIN_EMAIL", " Bia@example.com");
  expect([await isAdmin(db, "ana"), await isAdmin(db, "bia")]).toEqual([false, true]);

  await lib.createFamily(db, "ana", "Silva");
  await lib.addBooks(db, "ana", [{ title: "Duna" }, { title: "Iracema" }]);
  await lib.addBooks(db, "robo", [{ title: "Vidas Secas" }]);
  await recordVisit(db, "ana");
  await recordVisit(db, "ana");
  await recordVisit(db, "robo");

  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.stubGlobal("fetch", async () =>
    Response.json({ choices: [] }, { headers: { "x-ratelimit-remaining-requests": "97", "x-ratelimit-limit-requests": "100" } }),
  );
  await readShelfPhoto("data:image/jpeg;base64,AA", "leia");
  await rememberQuota(db);
  await rememberQuota(db);

  const usage = await getUsage(db);
  expect(usage).toMatchObject({ accounts: 2, active: 1, books: 2, lent: 0, families: 1, quotas: [{ kind: "texto", remaining: 97, limit: 100 }] });
  expect(usage.daily).toHaveLength(14);
  expect(usage.daily.at(-1)).toEqual({ day: today(), n: 1 });
  expect(usage.features[0]).toEqual({ label: "Livros adicionados", n: 2 });
  expect(usage.people.find((p) => p.id === "ana")).toMatchObject({ books: 2, days: 1 });
  expect(usage.bytes).toBeGreaterThan(0);
});
