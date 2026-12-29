import { FocusTimer } from "@/components/focus-timer";
import { getDb } from "@/db";
import { getGoals } from "@/lib/goals";
import { getBook } from "@/lib/library";
import { getReadShelf, readingOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Modo concentração" };

/** O timer de leitura, sem o resto do app em volta. */
export default async function Foco({ searchParams }: { searchParams: Promise<{ livro?: string }> }) {
  const { livro = "" } = await searchParams;
  const user = await requireUser(`/leitura/foco${livro && `?livro=${encodeURIComponent(livro)}`}`);
  const [shelf, asked, goals] = await Promise.all([getReadShelf(getDb(), user.id), getBook(getDb(), user.id, livro), getGoals(getDb(), user.id)]);
  const chapters = (id: string) => goals.some((g) => g.bookId === id && g.chapters > 0);
  const books = readingOf(shelf).map(({ readingId, title, author, coverUrl }) => ({ id: readingId!, title, author, coverUrl, chapters: chapters(readingId!) }));
  if (asked && !books.some((b) => b.id === asked.id)) books.unshift({ id: asked.id, title: asked.title, author: asked.author, coverUrl: asked.coverUrl, chapters: chapters(asked.id) });
  return <FocusTimer me={user.id} books={books} first={asked?.id ?? books[0]?.id ?? ""} />;
}
