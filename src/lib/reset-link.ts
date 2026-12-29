import { and, eq, like } from "drizzle-orm";
import type { Db } from "@/db";
import { account, verification } from "@/db/schema";
import { getAuth } from "./auth";
import { newId } from "./new-id";
import { UserError } from "./library";

/** O link vale por um dia e para uma troca só. */
const HOURS = 24;
/** O nome que o Better Auth procura quando a pessoa manda a senha nova. */
const PREFIX = "reset-password:";

/** Quem entra com e-mail e senha. Conta só do Google não tem senha para trocar. */
export async function withPassword(db: Db) {
  return new Set((await db.select({ id: account.userId }).from(account).where(eq(account.providerId, "credential"))).map((a) => a.id));
}

/** O código de uma senha nova para outra pessoa. Quem chama confere se é quem cuida do app. O link anterior dela deixa de valer. */
export async function createResetToken(db: Db, userId: string) {
  if (!(await withPassword(db)).has(userId)) throw new UserError("Essa conta não entra com senha.");
  await db.delete(verification).where(and(eq(verification.value, userId), like(verification.identifier, `${PREFIX}%`)));
  const token = `${newId()}${newId()}`.replace(/-/g, "");
  const { internalAdapter } = await getAuth().$context;
  await internalAdapter.createVerificationValue({ identifier: PREFIX + token, value: userId, expiresAt: new Date(Date.now() + HOURS * 3_600_000) });
  return token;
}
