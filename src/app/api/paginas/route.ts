import { getDb } from "@/db";
import { findBookPages } from "@/lib/page-pace";
import { findPages } from "@/lib/plan-candidates";
import { currentUser } from "@/lib/session";

export const maxDuration = 60;

/** Quantas páginas têm os livros que a tela está mostrando. Vem à parte para a lista não esperar os catálogos. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ pages: {} }, { status: 401 });
  const { livros } = ((await request.json().catch(() => null)) ?? {}) as { livros?: unknown };
  const keys = Array.isArray(livros) ? livros.filter((k): k is string => typeof k === "string") : [];
  return Response.json({ pages: await findPages(getDb(), user.id, keys) });
}

/** As páginas de um livro só, para calcular quanto tempo ele leva. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ pages: null }, { status: 401 });
  return Response.json({ pages: await findBookPages(getDb(), user.id, new URL(request.url).searchParams.get("livro") ?? "") }, { headers: { "Cache-Control": "no-store" } });
}
