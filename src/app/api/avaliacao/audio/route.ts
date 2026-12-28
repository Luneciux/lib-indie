import { getDb } from "@/db";
import { isUuid } from "@/lib/library";
import { getReviewAudio } from "@/lib/reading";
import { currentUser } from "@/lib/session";

/** O áudio de uma avaliação, para quem pode ver o livro. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const params = new URL(request.url).searchParams;
  const bookId = params.get("livro") ?? "";
  const audio = isUuid(bookId) ? await getReviewAudio(getDb(), user.id, params.get("de") ?? "", bookId) : null;
  if (!audio) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(audio.data), {
    headers: { "content-type": audio.type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=86400" },
  });
}
