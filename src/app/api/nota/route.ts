import { getDb } from "@/db";
import { publicRating } from "@/lib/book-search";
import { getBook } from "@/lib/library";
import { currentUser } from "@/lib/session";

/** A nota pública do livro, para comparar com a da família. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ rating: null }, { status: 401 });
  const book = await getBook(getDb(), user.id, new URL(request.url).searchParams.get("livro") ?? "");
  if (!book) return Response.json({ rating: null }, { status: 404 });
  try {
    const rating = await publicRating({ title: book.title, author: book.author });
    return Response.json({ rating }, { headers: { "Cache-Control": "private, max-age=604800" } });
  } catch {
    return Response.json({ rating: null }, { status: 502 });
  }
}
