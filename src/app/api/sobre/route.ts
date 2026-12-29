import { getDb } from "@/db";
import { bookInfo } from "@/lib/book-info";
import { getBook } from "@/lib/library";
import { currentUser } from "@/lib/session";

/** Sinopse, páginas, história do livro e autor. Vem à parte para a página não esperar os catálogos. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ info: null }, { status: 401 });
  const book = await getBook(getDb(), user.id, new URL(request.url).searchParams.get("livro") ?? "");
  if (!book) return Response.json({ info: null }, { status: 404 });
  try {
    const { complete, ...info } = await bookInfo(book);
    // Um catálogo fora do ar não pode deixar o livro incompleto por muito tempo.
    // O título pode ser corrigido, então o aparelho guarda pouco. O servidor já guarda as respostas dos catálogos.
    return Response.json({ info }, { headers: { "Cache-Control": complete ? "private, max-age=300" : "no-store" } });
  } catch {
    return Response.json({ info: null }, { status: 502 });
  }
}
