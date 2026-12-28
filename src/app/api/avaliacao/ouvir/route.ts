import { after } from "next/server";
import { getDb } from "@/db";
import { AiError, aiEnabled, AiLimitError, answersFrom, transcribe } from "@/lib/ai";
import { limitResponse, pausedUntil, rememberPause, rememberQuota } from "@/lib/ai-pause";
import { UserError } from "@/lib/library";
import { readAudio } from "@/lib/reading";
import { currentUser } from "@/lib/session";

export const maxDuration = 60;

/** Escuta o áudio e sugere o texto e as respostas. Nada é guardado aqui. */
export async function POST(request: Request) {
  if (!(await currentUser())) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  if (!aiEnabled()) return Response.json({ error: "A IA não está ligada." }, { status: 404 });
  const paused = await pausedUntil(getDb(), ["texto", "voz"]);
  if (paused) return limitResponse(paused);
  let text = "";
  after(() => rememberQuota(getDb()));
  try {
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File)) return Response.json({ error: "Faltou o áudio." }, { status: 400 });
    await readAudio(audio);
    text = await transcribe(audio);
    if (!text) return Response.json({ error: "Não deu para entender o áudio." }, { status: 422 });
    return Response.json({ text, answers: await answersFrom(String(form.get("title") ?? "").slice(0, 300), text) });
  } catch (error) {
    if (error instanceof AiLimitError) {
      await rememberPause(getDb(), error);
      // O limite pode acabar entre ouvir e responder: o texto já ouvido não se perde.
      return text ? Response.json({ text, until: error.until.toISOString() }) : limitResponse(error.until);
    }
    if (error instanceof AiError && text) return Response.json({ text, error: error.message });
    if (error instanceof AiError || error instanceof UserError) return Response.json({ error: error.message }, { status: 502 });
    throw error;
  }
}
