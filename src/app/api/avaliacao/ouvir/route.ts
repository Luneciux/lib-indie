import { AiError, aiEnabled, answersFrom, transcribe } from "@/lib/ai";
import { UserError } from "@/lib/library";
import { readAudio } from "@/lib/reading";
import { currentUser } from "@/lib/session";

export const maxDuration = 60;

/** Escuta o áudio e sugere o texto e as respostas. Nada é guardado aqui. */
export async function POST(request: Request) {
  if (!(await currentUser())) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  if (!aiEnabled()) return Response.json({ error: "A IA não está ligada." }, { status: 404 });
  try {
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File)) return Response.json({ error: "Faltou o áudio." }, { status: 400 });
    await readAudio(audio);
    const text = await transcribe(audio);
    if (!text) return Response.json({ error: "Não deu para entender o áudio." }, { status: 422 });
    return Response.json({ text, answers: await answersFrom(String(form.get("title") ?? "").slice(0, 300), text) });
  } catch (error) {
    if (error instanceof AiError || error instanceof UserError) return Response.json({ error: error.message }, { status: 502 });
    throw error;
  }
}
