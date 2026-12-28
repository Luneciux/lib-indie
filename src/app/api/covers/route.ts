import { getDb } from "@/db";
import { asIsbn, coverOptions, coversByIsbn } from "@/lib/book-search";
import { getBook } from "@/lib/library";
import { currentUser } from "@/lib/session";

/** Capas que o dono e quem mora com ele podem escolher para um livro. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const book = await getBook(getDb(), user.id, params.get("book") ?? "");
  if (!book?.canEdit) return Response.json({ error: "Livro não encontrado." }, { status: 404 });
  const typed = params.get("isbn");
  const isbn = typed && asIsbn(typed);
  if (typed && !isbn) return Response.json({ error: "O ISBN tem 13 números, ou 10 nos livros antigos." }, { status: 400 });
  try {
    const covers = isbn ? await coversByIsbn(isbn) : [];
    if (!isbn && book.isbn) {
      // A edição que está guardada vem antes das outras do mesmo título.
      const [own, others] = await Promise.all([coversByIsbn(book.isbn).catch(() => []), coverOptions(book)]);
      return Response.json({ covers: [...new Set([...own, ...others])] });
    }
    // Sem imagem desta edição, valem as do mesmo título, e aí é o dono quem confere.
    return Response.json(covers.length ? { covers, exact: true } : { covers: await coverOptions(book) });
  } catch {
    return Response.json({ error: "A busca de capas está fora do ar. Tente mais tarde." }, { status: 502 });
  }
}
