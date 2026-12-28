import { getDb } from "@/db";
import { getSharedAudio } from "@/lib/shares";

/** O áudio de uma avaliação que a pessoa escolheu mandar por link. */
export async function GET(request: Request) {
  const audio = await getSharedAudio(getDb(), new URL(request.url).searchParams.get("link") ?? "");
  if (!audio) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(audio.data), {
    headers: { "content-type": audio.type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=300" },
  });
}
