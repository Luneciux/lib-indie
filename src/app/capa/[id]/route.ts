import { openLibraryCover } from "@/lib/covers";

/** Entrega a capa do Open Library com cache longo. Um id sempre aponta para a mesma imagem. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id)) return new Response(null, { status: 404 });
  try {
    const image = await fetch(openLibraryCover(Number(id)), {
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "estante-app/1.0" },
    });
    const type = image.headers.get("content-type") ?? "";
    if (!image.ok || !type.startsWith("image/")) throw new Error(`capa ${id}: ${image.status} ${type}`);
    return new Response(await image.arrayBuffer(), {
      headers: {
        "content-type": type,
        "x-content-type-options": "nosniff",
        "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch (error) {
    console.warn("Capa:", error instanceof Error ? error.message : error);
    return new Response(null, { status: 404, headers: { "cache-control": "public, max-age=300" } });
  }
}
