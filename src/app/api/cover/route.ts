import { lookUp } from "@/lib/book-search";
import { currentUser } from "@/lib/session";

/** A capa provável de um livro que ainda não foi guardado. */
export async function GET(request: Request) {
  if (!(await currentUser())) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const text = (name: string) => (params.get(name) ?? "").trim().slice(0, 300);
  if (!text("title")) return Response.json({ cover: null });
  try {
    const { coverUrl } = await lookUp({ title: text("title"), author: text("author") });
    return Response.json({ cover: coverUrl }, { headers: { "Cache-Control": "private, max-age=86400" } });
  } catch {
    return Response.json({ error: "A busca de capas está fora do ar." }, { status: 502 });
  }
}
