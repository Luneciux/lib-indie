import { getDb } from "@/db";
import { bookInfo } from "@/lib/book-info";
import { findIsbn } from "@/lib/find-isbn";
import { getBook, wantsIsbn } from "@/lib/library";
import { currentUser } from "@/lib/session";

/** Sinopse, páginas, história do livro e autor. Vem à parte para a página não esperar os catálogos. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ info: null }, { status: 401 });
  const book = await getBook(getDb(), user.id, new URL(request.url).searchParams.get("livro") ?? "");
  if (!book) return Response.json({ info: null }, { status: 404 });
  try {
    // Com a capa a gente sabe a edição, e com a edição o número certo de páginas.
    const search = wantsIsbn(book);
    const isbn = search ? await findIsbn(book).catch(() => null) : book.isbn;
    const { complete, ...found } = await bookInfo({ title: book.title, author: book.author, isbn });
    const info = { ...found, isbn, byCover: isbn !== null && (search || book.isbnCover !== null) };
    // Um catálogo fora do ar não pode deixar o livro incompleto por muito tempo.
    // O título pode ser corrigido, então o aparelho guarda pouco. O servidor já guarda as respostas dos catálogos.
    return Response.json({ info }, { headers: { "Cache-Control": complete ? "private, max-age=300" : "no-store" } });
  } catch {
    return Response.json({ info: null }, { status: 502 });
  }
}
