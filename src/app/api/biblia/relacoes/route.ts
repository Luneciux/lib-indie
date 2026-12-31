import { getDb, isConfigured } from "@/db";
import { MOST, saveAnswers, type Answer } from "@/lib/bible-research";

const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 500) : "");

/** A tarefa do Claude devolve aqui o que achou, com a senha que recebeu no pedido. */
export async function POST(request: Request) {
  if (!isConfigured()) return Response.json({ error: "sem banco" }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { ticket?: unknown; books?: unknown } | null;
  if (!body || !text(body.ticket) || !Array.isArray(body.books)) return Response.json({ error: "faltou ticket ou books" }, { status: 400 });
  const answers = body.books.slice(0, MOST).map((b: Record<string, unknown> | null): Answer => ({ key: text(b?.key), direct: text(b?.direct), theme: text(b?.theme) }));
  const result = await saveAnswers(getDb(), text(body.ticket), answers);
  return result ? Response.json(result) : Response.json({ error: "senha errada ou vencida" }, { status: 403 });
}
