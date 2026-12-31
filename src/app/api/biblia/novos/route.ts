import { getDb, isConfigured } from "@/db";
import { giveBack, prepare } from "@/lib/bible-research";
import { isRoutine } from "@/lib/github-routine";

const headers = { "cache-control": "no-store" };
const no = (status: number) => new Response(null, { status, headers });

/** A rotina do GitHub pergunta uma vez por dia. 204: não há livro novo, e ela para ali. */
export async function POST(request: Request) {
  if (!isConfigured()) return no(503);
  if (!(await isRoutine(request))) return no(401);
  const asked = await prepare(getDb());
  return asked ? Response.json(asked, { headers }) : no(204);
}

/** A rotina não conseguiu acionar a tarefa: os livros voltam para a próxima vez. */
export async function DELETE(request: Request) {
  if (!isConfigured()) return no(503);
  if (!(await isRoutine(request))) return no(401);
  const body = (await request.json().catch(() => null)) as { ticket?: unknown } | null;
  if (typeof body?.ticket !== "string") return no(400);
  await giveBack(getDb(), body.ticket);
  return no(204);
}
