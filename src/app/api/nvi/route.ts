import { hasNvi, NviBusy, nviChapter } from "@/lib/nvi";
import { currentUser } from "@/lib/session";

const headers = { "cache-control": "private, no-store" };

/** Um capítulo da NVI, para quem está na conta. Não fica guardado no aparelho. */
export async function GET(request: Request) {
  if (!(await currentUser())) return Response.json({ error: "entrar" }, { status: 401, headers });
  if (!hasNvi()) return Response.json({ error: "sem chave" }, { status: 503, headers });
  const query = new URL(request.url).searchParams;
  try {
    const chapter = await nviChapter({ book: query.get("livro") ?? "", chapter: Number(query.get("capitulo")) });
    return chapter ? Response.json(chapter, { headers }) : Response.json({ error: "não existe" }, { status: 404, headers });
  } catch (error) {
    console.error("NVI:", error instanceof Error ? error.message : error);
    if (error instanceof NviBusy) return Response.json({ error: "limite", wait: error.seconds }, { status: 429, headers });
    return Response.json({ error: "fora do ar" }, { status: 502, headers });
  }
}
