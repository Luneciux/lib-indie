import { after } from "next/server";
import { getDb } from "@/db";
import { AiError, aiEnabled, AiLimitError, transcribe } from "./ai";
import { limitResponse, pausedUntil, rememberPause, rememberQuota } from "./ai-pause";
import { audioProblem } from "./audio";
import { currentUser } from "./session";

type Options<T> = {
  /** Tamanho máximo do áudio, em bytes. */
  maxAudio: number;
  /** Quantas letras da fala interessam. */
  maxText: number;
  /** O que fazer com o que a pessoa contou. */
  work: (told: string, book: { title: string; author: string }) => Promise<T>;
};

/** Ouve o áudio, junta com o que a pessoa escreveu e passa para a IA. Nada é guardado aqui. */
export async function hear<T extends object>(request: Request, { maxAudio, maxText, work }: Options<T>): Promise<Response> {
  if (!(await currentUser())) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  if (!aiEnabled()) return Response.json({ error: "A IA não está ligada." }, { status: 404 });
  const form = await request.formData();
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const audio = form.get("audio");
  const file = audio instanceof File && audio.size > 0 ? audio : null;
  const problem = file && audioProblem(file, maxAudio);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  const notes = field("notes").slice(0, maxText);
  if (!file && !notes) return Response.json({ error: "Grave um áudio ou escreva o que achou." }, { status: 400 });
  const paused = await pausedUntil(getDb(), file ? ["texto", "voz"] : ["texto"]);
  if (paused) return limitResponse(paused);
  after(() => rememberQuota(getDb()));
  let text = "";
  try {
    const speech = file ? await transcribe(file, maxText) : "";
    if (file && !speech) return Response.json({ error: "Não deu para entender o áudio." }, { status: 422 });
    text = [notes, speech].filter(Boolean).join("\n\n").slice(0, maxText);
    const made = await work(text, { title: field("title").slice(0, 300), author: field("author").slice(0, 300) });
    return Response.json({ text, ...made });
  } catch (error) {
    // O que já foi ouvido volta junto com o problema, para a pessoa não precisar gravar de novo.
    if (error instanceof AiLimitError) {
      await rememberPause(getDb(), error);
      return text ? Response.json({ text, until: error.until.toISOString() }) : limitResponse(error.until);
    }
    if (error instanceof AiError) return Response.json({ text, error: error.message }, { status: text ? 200 : 502 });
    throw error;
  }
}
