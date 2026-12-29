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

/** Só liga o botão com credenciais de verdade: o valor provisório "COLE_AQUI" não conta. */
export const googleEnabled = () => {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = process.env;
  return Boolean(id?.trim().endsWith(".apps.googleusercontent.com") && secret && secret.trim() !== "COLE_AQUI");
};

function createAuth() {
  return betterAuth({
    baseURL: appUrl(),
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: [https(process.env.VERCEL_URL), https(process.env.VERCEL_BRANCH_URL)].filter(
      (o): o is string => Boolean(o),
    ),
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    // Não há envio de e-mail: o link de senha nova sai do painel (reset-link.ts). Trocar a senha derruba as sessões abertas.
    emailAndPassword: { enabled: true, minPasswordLength: 8, revokeSessionsOnPasswordReset: true },
    socialProviders: googleEnabled()
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
            prompt: "select_account",
          },
        }
      : {},
    // O e-mail do cadastro com senha não é confirmado, então uma conta Google
    // nunca é unida automaticamente a uma conta de senha com o mesmo e-mail.
    // A sessão vai assinada no cookie por alguns minutos: nem toda tela precisa perguntar ao banco quem é.
    // Trocar a versão derruba as sessões guardadas nos cookies, como na limpeza da base.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60, version: "2" } },
    account: { accountLinking: { enabled: false } },
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;
export const getAuth = () => (instance ??= createAuth());
