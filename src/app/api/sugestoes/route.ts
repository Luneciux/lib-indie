import { getDb } from "@/db";
import { getMyReads } from "@/lib/reading";
import { currentUser } from "@/lib/session";
import { getShelfItems } from "@/lib/shelf-items";
import { toBuy } from "@/lib/suggestions";
import { getTaste } from "@/lib/taste";

/** Livros para comprar. Vem à parte porque o catálogo pode demorar, e a tela inicial não espera. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ books: [], more: false }, { status: 401 });
  const page = Math.min(99, Math.max(0, Math.floor(Number(new URL(request.url).searchParams.get("pagina"))) || 0));
  const [{ items }, reads, taste] = await Promise.all([getShelfItems(getDb(), user.id), getMyReads(getDb(), user.id), getTaste(getDb(), user.id)]);
  try {
    return Response.json(await toBuy(items, reads, page, undefined, taste), { headers: { "Cache-Control": "private, max-age=600" } });
  } catch {
    return Response.json({ books: [], more: false }, { status: 502 });
  }
}
