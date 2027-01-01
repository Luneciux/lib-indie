import { getDb } from "@/db";
import { saveMark } from "@/lib/bible-reads";
import { UserError } from "@/lib/library";
import type { Mark } from "@/lib/offline-marks";
import { savePlanDays } from "@/lib/plan-progress";
import { currentUser } from "@/lib/session";

/** Os capítulos marcados sem internet, que chegam quando ela volta. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const body = (await request.json().catch(() => null)) as { user?: unknown; marks?: unknown } | null;
  if (!Array.isArray(body?.marks) || body.marks.length > 200) return new Response(null, { status: 400 });
  // A fila é de quem marcou: se outra conta entrou no aparelho, ela espera a dona voltar.
  if (body.user !== user.id) return new Response(null, { status: 409 });
  const days = new Set<string>();
  for (const mark of body.marks as Mark[]) {
    try {
      await saveMark(getDb(), user.id, mark);
      days.add(mark.day);
    } catch (error) {
      // Uma marca impossível não segura as outras.
      if (!(error instanceof UserError || error instanceof TypeError)) throw error;
      console.warn("Marca guardada recusada:", error.message);
    }
  }
  for (const day of days) await savePlanDays(getDb(), user.id, { day });
  return new Response(null, { status: 204 });
}
