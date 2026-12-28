import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/db";
import * as schema from "@/db/schema";

const https = (host?: string) => (host ? `https://${host}` : undefined);

/** Endereço público do app: produção usa o domínio fixo, preview usa o da branch. */
export function appUrl(): string {
  const env = process.env;
  return (
    env.BETTER_AUTH_URL ||
    (env.VERCEL_ENV === "production" ? https(env.VERCEL_PROJECT_PRODUCTION_URL) : undefined) ||
    https(env.VERCEL_BRANCH_URL) ||
    https(env.VERCEL_URL) ||
    "http://localhost:3000"
  );
}

export const googleEnabled = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

function createAuth() {
  return betterAuth({
    baseURL: appUrl(),
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: [https(process.env.VERCEL_URL), https(process.env.VERCEL_BRANCH_URL)].filter(
      (o): o is string => Boolean(o),
    ),
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    socialProviders: googleEnabled()
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            prompt: "select_account",
          },
        }
      : {},
    // O e-mail do cadastro com senha não é confirmado, então uma conta Google
    // nunca é unida automaticamente a uma conta de senha com o mesmo e-mail.
    account: { accountLinking: { enabled: false } },
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;
export const getAuth = () => (instance ??= createAuth());
