import { searchBooks } from "@/lib/book-search";
import { currentUser } from "@/lib/session";

export async function GET(request: Request) {
  if (!(await currentUser())) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 200) ?? "";
  if (query.length < 2) return Response.json({ books: [] });
  try {
    return Response.json({ books: await searchBooks(query) });
  } catch {
    return Response.json(
      { error: "A busca está fora do ar. Dá para preencher o livro à mão aqui embaixo." },
      { status: 502 },
    );
  }
}
