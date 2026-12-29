import { after } from "next/server";
import { getDb } from "@/db";
import { AiError, aiEnabled, AiLimitError, quizFor } from "@/lib/ai";
import { limitResponse, pausedUntil, rememberPause, rememberQuota } from "@/lib/ai-pause";
import { bookInfo } from "@/lib/book-info";
import { UserError } from "@/lib/library";
import { getQuiz, keepQuiz, quizBook } from "@/lib/quiz";
import { currentUser } from "@/lib/session";

export const maxDuration = 60;

/** Cria o quiz do livro, se ainda não houver um. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const { livro } = (await request.json().catch(() => ({}))) as { livro?: unknown };
  const db = getDb();
  try {
    const book = await quizBook(db, user.id, String(livro));
    if ((await getQuiz(db, user.id, book)).state !== "new") return Response.json({});
    if (!aiEnabled()) return Response.json({ error: "A IA não está ligada." }, { status: 404 });
    const paused = await pausedUntil(db, ["texto"]);
    if (paused) return limitResponse(paused);
    after(() => rememberQuota(db));
    const info = await bookInfo(book).catch(() => null);
    await keepQuiz(db, book, await quizFor(book, info?.synopsis?.text ?? ""));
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
