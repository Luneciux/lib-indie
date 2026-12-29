import { after } from "next/server";
import { getDb } from "@/db";
import { AiError, aiEnabled, AiLimitError, quizFor } from "@/lib/ai";
import { limitResponse, nearLimit, pausedUntil, rememberPause, rememberQuota } from "@/lib/ai-pause";
import { bookInfo } from "@/lib/book-info";
import { UserError } from "@/lib/library";
import { getQuiz, keepQuiz, missingQuizzes, quizSpot } from "@/lib/quiz";
import { currentUser } from "@/lib/session";

export const maxDuration = 60;

/** Cria o quiz do livro ou do capítulo, se ainda não houver um. O do capítulo já adianta os seguintes. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const { livro, capitulo } = (await request.json().catch(() => ({}))) as { livro?: unknown; capitulo?: unknown };
  const db = getDb();
  try {
    const spot = await quizSpot(db, user.id, String(livro), Number(capitulo ?? 0));
    if ((await getQuiz(db, user.id, spot)).state !== "new") return Response.json({});
    if (!aiEnabled()) return Response.json({ error: "A IA não está ligada." }, { status: 404 });
    const paused = await pausedUntil(db, ["texto"]);
    if (paused) return limitResponse(paused);
    if (spot.chapter && (await nearLimit(db))) return Response.json({ error: "O limite grátis da IA está no fim, e o resto fica para as avaliações. Tente mais tarde ou responda tudo no final." }, { status: 429 });
    after(() => rememberQuota(db));
    const synopsis = (await bookInfo(spot.book).catch(() => null))?.synopsis?.text ?? "";
    if (spot.chapter) {
      const missing = new Set(await missingQuizzes(db, spot.next.map((n) => n.key)));
      const list = spot.next.filter((n) => missing.has(n.key));
      const sets = await quizFor(spot.book, synopsis, { list: list.map((n) => n.chapter), total: spot.total });
      for (const [i, { key }] of list.entries()) await keepQuiz(db, key, sets[i]!);
    } else await keepQuiz(db, spot.key, (await quizFor(spot.book, synopsis))[0]!);
    return Response.json({});
  } catch (error) {
    if (error instanceof AiLimitError) {
      await rememberPause(db, error);
      return limitResponse(error.until);
    }
    if (error instanceof AiError || error instanceof UserError) return Response.json({ error: error.message }, { status: 502 });
    throw error;
  }
}
