import { PageTimer } from "@/components/page-timer";
import { getDb } from "@/db";
import { getGoals } from "@/lib/goals";
import { getBook } from "@/lib/library";
import { getReadShelf, readingOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Tempo por página" };

/** Cronometra algumas páginas e conta quanto tempo leva o livro inteiro. */
export default async function Ritmo({ searchParams }: { searchParams: Promise<{ livro?: string | string[] }> }) {
  const { livro } = await searchParams;
  const asked = typeof livro === "string" ? livro : "";
  const user = await requireUser(`/leitura/ritmo${asked && `?livro=${encodeURIComponent(asked)}`}`);
  const [shelf, target, goals] = await Promise.all([getReadShelf(getDb(), user.id), getBook(getDb(), user.id, asked), getGoals(getDb(), user.id)]);
  const goalOf = (id: string) => {
    const goal = goals.find((g) => g.bookId === id);
    return goal && goal.unit !== "capitulos" ? { unit: goal.unit, perDay: goal.perDay } : null;
  };
  const books = readingOf(shelf).map(({ readingId, title, author, coverUrl }) => ({ id: readingId!, title, author, coverUrl, goal: goalOf(readingId!) }));
  if (target && !books.some((b) => b.id === target.id)) books.unshift({ id: target.id, title: target.title, author: target.author, coverUrl: target.coverUrl, goal: goalOf(target.id) });
  return <PageTimer me={user.id} books={books} first={target?.id ?? books[0]?.id ?? ""} />;
}
