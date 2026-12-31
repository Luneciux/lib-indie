import { getDb } from "@/db";
import type { OfflineInfo } from "@/lib/offline";
import { getRoadmaps, isOver } from "@/lib/roadmaps";
import { currentUser } from "@/lib/session";
import { isSolo } from "@/lib/setup";
import { showsBible } from "@/lib/taste";

/** As telas que o app instalado guarda para abrir sem internet. */
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ user: null, pages: [], bible: false } satisfies OfflineInfo);
  const db = getDb();
  const [solo, bible, roadmaps] = await Promise.all([isSolo(db, user.id), showsBible(db, user.id), getRoadmaps(db, user.id)]);
  const plans = roadmaps.filter((p) => !isOver(p));
  const pages = [
    "/", "/buscar", "/listas", "/listas/quero-ler", "/listas/estou-lendo", "/listas/ja-li", "/emprestados", "/perfil", "/pomodoro", "/planos",
    ...(solo ? [] : ["/familia"]),
    ...plans.map((p) => `/planos/${p.id}`),
    ...(bible ? ["/biblia", "/biblia/ler", ...plans.filter((p) => p.bible).map((p) => `/biblia/ler?plano=${p.id}`)] : []),
  ];
  return Response.json({ user: user.id, pages, bible } satisfies OfflineInfo, { headers: { "cache-control": "no-store" } });
}
