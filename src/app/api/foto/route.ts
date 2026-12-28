import { after } from "next/server";
import { getDb } from "@/db";
import { AiError, aiEnabled, AiLimitError, readShelfPhoto } from "@/lib/ai";
import { limitResponse, pausedUntil, rememberPause, rememberQuota } from "@/lib/ai-pause";
import { currentUser } from "@/lib/session";
import { SHELF_PROMPT } from "@/lib/shelf-import";

export const maxDuration = 60;
const MAX_PHOTO = 4_000_000;

/** Lê a foto da estante com a IA. A foto não é guardada. */
export async function POST(request: Request) {
  if (!(await currentUser())) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  if (!aiEnabled()) return Response.json({ error: "A IA não está ligada." }, { status: 404 });
  const photo = await request.arrayBuffer();
  if (request.headers.get("content-type") !== "image/jpeg" || !photo.byteLength || photo.byteLength > MAX_PHOTO)
    return Response.json({ error: "Essa foto não funciona aqui. Tente outra." }, { status: 400 });
  const paused = await pausedUntil(getDb(), ["texto"]);
  if (paused) return limitResponse(paused);
  after(() => rememberQuota(getDb()));
  try {
    const answer = await readShelfPhoto(`data:image/jpeg;base64,${Buffer.from(photo).toString("base64")}`, SHELF_PROMPT);
    return Response.json({ answer });
  } catch (error) {
    if (error instanceof AiLimitError) {
      await rememberPause(getDb(), error);
      return limitResponse(error.until);
    }
    if (error instanceof AiError) return Response.json({ error: error.message }, { status: 502 });
    throw error;
  }
}
