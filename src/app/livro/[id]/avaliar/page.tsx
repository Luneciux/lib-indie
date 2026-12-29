import Link from "next/link";
import { notFound } from "next/navigation";
import { Backdrop } from "@/components/backdrop";
import { ReviewForm } from "@/components/review-form";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { aiEnabled } from "@/lib/ai";
import { pausedUntil } from "@/lib/ai-pause";
import { getBook } from "@/lib/library";
import { getCopies, reviewsOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

export default async function Avaliar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}/avaliar`);
  const book = await getBook(getDb(), user.id, id);
  if (!book) notFound();
  const ai = aiEnabled();
  const paused = ai ? await pausedUntil(getDb(), ["texto", "voz"]) : null;
  const copies = await getCopies(getDb(), user.id, book);
  const [mine] = await reviewsOf(getDb(), copies.map((c) => c.id), [user.id]);
  return (
    <Screen back={`/livro/${id}`} hero={<Backdrop url={book.coverUrl} />} title="O que você achou?" tagline={book.title}>
      <ReviewForm
        book={{ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl }}
        before={mine && { answers: mine.answers, questions: mine.questions, score: mine.score, comment: mine.comment, hasAudio: mine.hasAudio }}
        ai={ai}
        paused={paused?.toISOString() ?? null}
      />
      {!mine && (
        <Link href={`/livro/${id}`} className="button quiet">
          Avaliar depois
        </Link>
      )}
    </Screen>
  );
}
