import { getDb } from "@/db";
import { coverOptions } from "@/lib/book-search";
import { getBook } from "@/lib/library";
import { currentUser } from "@/lib/session";

/** Capas que o dono pode escolher para um livro. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const book = await getBook(getDb(), user.id, new URL(request.url).searchParams.get("book") ?? "");
  if (!book?.isMine) return Response.json({ error: "Livro não encontrado." }, { status: 404 });
  try {
    return Response.json({ covers: await coverOptions(book) });
  } catch {
    return Response.json({ error: "A busca de capas está fora do ar. Tente mais tarde." }, { status: 502 });
  }
}
