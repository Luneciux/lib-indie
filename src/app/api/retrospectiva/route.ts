import { getDb } from "@/db";
import { bookInfo } from "@/lib/book-info";
import { getShelf } from "@/lib/library";
import { currentUser } from "@/lib/session";

const MAX = 5;

/** Quantas páginas têm estes livros, um punhado por vez. Zero é quando nenhum catálogo sabe. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ pages: {} }, { status: 401 });
  const ids = (new URL(request.url).searchParams.get("livros") ?? "").split(",").slice(0, MAX);
  const books = (await getShelf(getDb(), user.id)).filter((b) => ids.includes(b.id));
  const found = await Promise.all(
    books.map(async (b) => {
      try {
        const info = await bookInfo(b);
        return info.pages || info.complete ? [[b.id, info.pages?.count ?? 0] as const] : [];
      } catch {
        return [];
      }
    }),
  );
  return Response.json({ pages: Object.fromEntries(found.flat()) }, { headers: { "Cache-Control": "no-store" } });
}
