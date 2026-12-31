// Pede a NVI à YouVersion Platform. Só no servidor: a chave não vai para o aparelho.
import { READABLE, type Place } from "./bible-text";
import { parseNvi, passageId, type NviChapter } from "./nvi-text";

/** A NVI em português na YouVersion. A 4360 é a edição de 2011. */
const NVI = 129;
const BASE = `https://api.youversion.com/v1/bibles/${NVI}`;

export const hasNvi = () => Boolean(process.env.YOUVERSION_APP_KEY?.trim());

async function ask(path: string, options: RequestInit) {
  const response = await fetch(`${BASE}${path}`, { ...options, headers: { "X-YVP-App-Key": process.env.YOUVERSION_APP_KEY!.trim(), accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`YouVersion ${path}: ${response.status}`);
  return (await response.json()) as Record<string, unknown>;
}

/** Um capítulo, com o aviso de direitos que a edição manda mostrar. Nada do texto fica guardado. */
export async function nviChapter(place: Place): Promise<NviChapter | null> {
  const id = passageId(place, READABLE);
  if (!id) return null;
  const [passage, about] = await Promise.all([
    ask(`/passages/${id}?format=html&include_headings=true&include_notes=true`, { cache: "no-store" }),
    ask("", { next: { revalidate: 86_400 } }),
  ]);
  const lines = parseNvi(String(passage.content ?? ""));
  const copyright = String(about.copyright || about.promotional_content || "").trim();
  if (!lines.length || !copyright) throw new Error(`YouVersion ${id}: resposta sem texto ou sem o aviso de direitos`);
  return { lines, copyright };
}
