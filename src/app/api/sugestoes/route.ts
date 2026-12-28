import { getDb } from "@/db";
import { getMyReads } from "@/lib/reading";
import { currentUser } from "@/lib/session";
import { getShelfItems } from "@/lib/shelf-items";
import { toBuy } from "@/lib/suggestions";

/** Livros para comprar. Vem à parte porque o catálogo pode demorar, e a tela inicial não espera. */
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ books: [] }, { status: 401 });
  const [{ items }, reads] = await Promise.all([getShelfItems(getDb(), user.id), getMyReads(getDb(), user.id)]);
  try {
    return Response.json({ books: await toBuy(items, reads) }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch {
    return Response.json({ books: [] }, { status: 502 });
  }
}
