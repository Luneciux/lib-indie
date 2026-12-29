import { getDb } from "@/db";
import { cleanCoverUrl } from "@/lib/covers";
import { getBook } from "@/lib/library";
import { currentUser } from "@/lib/session";

const MAX_IMAGE = 5_000_000;

/** A imagem da capa de agora, para ajustar ou desenhar na retrospectiva. Quem vê o livro já vê a capa. O navegador não deixa mexer em imagem que vem direto de outro site. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const book = await getBook(getDb(), user.id, new URL(request.url).searchParams.get("book") ?? "");
  const source = cleanCoverUrl(book?.coverUrl);
  if (!source) return new Response(null, { status: 404 });
  try {
    const image = await fetch(source, { signal: AbortSignal.timeout(20_000), headers: { "user-agent": "estante-app/1.0" } });
    const type = image.headers.get("content-type") ?? "";
    if (!image.ok || !/^image\/(jpeg|png|webp|gif|avif)\b/.test(type)) throw new Error(`${image.status} ${type}`);
    const body = await image.arrayBuffer();
    if (body.byteLength > MAX_IMAGE) throw new Error("grande demais");
    return new Response(body, { headers: { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=3600" } });
  } catch (error) {
    console.warn("Capa para ajustar:", error instanceof Error ? error.message : error);
    return new Response(null, { status: 502 });
  }
}
