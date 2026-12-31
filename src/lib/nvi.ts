// Pede a NVI à YouVersion Platform. Só no servidor: a chave não vai para o aparelho.
import { READABLE, type Place } from "./bible-text";
import { parseNvi, passageId, type NviChapter } from "./nvi-text";

/** A NVI em português na YouVersion. A 4360 é a edição de 2011. */
const NVI = 129;
const BASE = `https://api.youversion.com/v1/bibles/${NVI}`;

export const hasNvi = () => Boolean(process.env.YOUVERSION_APP_KEY?.trim());

/** A YouVersion limita os pedidos do app inteiro e, passado o limite, manda esperar. */
export class NviBusy extends Error {
  constructor(readonly seconds: number) {
    super(`YouVersion: limite de pedidos, esperar ${seconds} s`);
  }
}
/** Insistir antes da hora estica a espera, então até lá nenhum pedido sai daqui. */
let pausedUntil = 0;

/** Quanto tempo a YouVersion deixa guardar cada resposta (o Cache-Control dela). Nesse prazo, um pedido igual não volta a ela. */
const KEEP = { text: 3600, about: 86_400 };

async function ask(path: string, seconds: number) {
  const left = Math.ceil((pausedUntil - Date.now()) / 1000);
  if (left > 0) throw new NviBusy(left);
  const response = await fetch(`${BASE}${path}`, { next: { revalidate: seconds }, headers: { "X-YVP-App-Key": process.env.YOUVERSION_APP_KEY!.trim(), accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (response.status === 429) {
    const wait = Number(response.headers.get("retry-after")) || 300;
    pausedUntil = Date.now() + wait * 1000;
    throw new NviBusy(wait);
  }
  if (!response.ok) throw new Error(`YouVersion ${path}: ${response.status}`);
  return (await response.json()) as Record<string, unknown>;
}

/** Um capítulo, com o aviso de direitos que a edição manda mostrar. */
export async function nviChapter(place: Place): Promise<NviChapter | null> {
  const id = passageId(place, READABLE);
  if (!id) return null;
  const [passage, about] = await Promise.all([
    ask(`/passages/${id}?format=html&include_headings=true&include_notes=true`, KEEP.text),
    ask("", KEEP.about),
  ]);
  const lines = parseNvi(String(passage.content ?? ""));
  const copyright = String(about.copyright || about.promotional_content || "").trim();
  if (!lines.length || !copyright) throw new Error(`YouVersion ${id}: resposta sem texto ou sem o aviso de direitos`);
  return { lines, copyright };
}
