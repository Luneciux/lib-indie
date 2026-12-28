import { getDb } from "@/db";
import { coverOfIsbn } from "@/lib/book-search";
import { openLibraryCover } from "@/lib/covers";
import { getCoverPhoto, isUuid } from "@/lib/library";
import { currentUser } from "@/lib/session";
import { isSharedCover } from "@/lib/shares";

const MAX_IMAGE = 5_000_000;

/** A foto do dono abre para quem está logado ou veio por um link do livro, e fica só no cache do aparelho. */
async function photo(id: string, link: string | null) {
  const allowed = (await currentUser()) || (link && (await isSharedCover(getDb(), link, id)));
  const data = allowed && (await getCoverPhoto(getDb(), id));
  if (!data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": "image/jpeg",
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
}

/** Entrega a capa com cache longo: do Open Library pelo id dela, ou da BrasilAPI pelo ISBN de 13 dígitos. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isUuid(id)) return photo(id, new URL(request.url).searchParams.get("link"));
  const isbn = /^97[89]\d{10}$/.test(id);
  if (!isbn && !/^[1-9]\d{0,9}$/.test(id)) return new Response(null, { status: 404 });
  try {
    const source = isbn ? await coverOfIsbn(id) : openLibraryCover(Number(id));
    if (!source) throw new Error(`capa ${id}: sem imagem`);
    const image = await fetch(source, {
      signal: AbortSignal.timeout(20_000),
      headers: { "user-agent": "estante-app/1.0" },
      // O cache da rede é limpo a cada versão publicada. Este continua, e poupa o site de origem, que é lento.
      cache: "force-cache",
    });
    const type = image.headers.get("content-type") ?? "";
    // SVG pode trazer script, e aqui a imagem sai no endereço do app.
    if (!image.ok || !/^image\/(jpeg|png|webp|gif|avif)\b/.test(type)) throw new Error(`capa ${id}: ${image.status} ${type}`);
    const body = await image.arrayBuffer();
    if (body.byteLength > MAX_IMAGE) throw new Error(`capa ${id}: grande demais`);
    return new Response(body, {
      headers: {
        "content-type": type,
        "x-content-type-options": "nosniff",
        "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch (error) {
    console.warn("Capa:", error instanceof Error ? error.message : error);
    return new Response(null, { status: 404, headers: { "cache-control": "public, max-age=30" } });
  }
}
