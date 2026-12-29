import { notFound } from "next/navigation";
import { Backdrop } from "@/components/backdrop";
import { EssayForm } from "@/components/essay-form";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { aiEnabled } from "@/lib/ai";
import { pausedUntil } from "@/lib/ai-pause";
import { essaysOf } from "@/lib/essays";
import { getBook } from "@/lib/library";
import { getCopies, reviewsOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

/** Escrever ou mudar a minha resenha. */
export default async function EscreverResenha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}/resenha`);
  const db = getDb();
  const book = await getBook(db, user.id, id);
  if (!book) notFound();
  const ai = aiEnabled();
  const ids = (await getCopies(db, user.id, book)).map((c) => c.id);
  const [paused, [mine], [review]] = await Promise.all([
    ai ? pausedUntil(db, ["texto", "voz"]) : null,
    essaysOf(db, ids, [user.id]),
    reviewsOf(db, ids, [user.id]),
  ]);
  return (
    <Screen back={`/livro/${id}/resenhas`} hero={<Backdrop url={book.coverUrl} />} title="Sua resenha" tagline={book.title}>
      <EssayForm
        book={{ id: book.id, title: book.title, author: book.author, coverUrl: book.coverUrl }}
        before={mine && { title: mine.title, body: mine.body }}
        comment={review?.comment ?? ""}
        ai={ai}
        paused={paused?.toISOString() ?? null}
      />
    </Screen>
  );
}
