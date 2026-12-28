import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isConfigured } from "@/db";
import { getAuth } from "./auth";

export const currentUser = cache(async () => {
  // Ler os cabeçalhos primeiro mantém toda página com login fora do cache estático.
  const requestHeaders = await headers();
  if (!isConfigured()) return null;
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session?.user ?? null;
});

/** Para páginas e ações: sem login, manda para a entrada. */
export async function requireUser(next?: string) {
  const user = await currentUser();
  if (!user) redirect(next ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar");
  return user;
}
