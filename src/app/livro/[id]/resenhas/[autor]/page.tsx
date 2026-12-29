import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEssay } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { Backdrop } from "@/components/backdrop";
import { Cover } from "@/components/cover";
import { EssayText } from "@/components/essay-text";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { formatDate } from "@/lib/dates";
import { essaysOf, readingMinutes } from "@/lib/essays";
import { getBook, householdIds } from "@/lib/library";
import { getCopies, reviewsOf } from "@/lib/reading";
import { formatScore } from "@/lib/review-score";
import { requireUser } from "@/lib/session";

/** Uma resenha inteira. */
export default async function Resenha({ params }: { params: Promise<{ id: string; autor: string }> }) {
  const { id, autor } = await params;
  const author = decodeURIComponent(autor);
  const user = await requireUser(`/livro/${id}/resenhas/${autor}`);
  const db = getDb();
  const book = await getBook(db, user.id, id);
  if (!book || !(await householdIds(db, user.id)).includes(author)) notFound();
  const ids = (await getCopies(db, user.id, book)).map((c) => c.id);
  const [[essay], [review]] = await Promise.all([essaysOf(db, ids, [author]), reviewsOf(db, ids, [author])]);
  if (!essay) notFound();
  const mine = author === user.id;
  return (
    <Screen
      back={`/livro/${book.id}/resenhas`}
      hero={<Backdrop url={book.coverUrl} />}
      menu={
        mine ? (
          <Sheet
            title="Sua resenha"
            trigger={<Dots />}
            triggerLabel="Opções da resenha"
            items={[
              { label: "Editar", href: `/livro/${book.id}/resenha` },
              {
                label: "Apagar a resenha",
                danger: true,
                panel: (
                  <>
                    <p>O texto some para todos. A sua nota continua.</p>
                    <ActionForm action={deleteEssay} submit="Apagar resenha" pendingLabel="Apagando…" tone="danger" hidden={{ bookId: book.id }} />
                  </>
                ),
              },
            ]}
          />
        ) : undefined
      }
    >
      <article className="essay">
        <h1>{essay.title}</h1>
        <div className="byline">
          <Avatar name={essay.name} image={essay.image} />
          <span>
            <b>{essay.name}</b>
            <small>
              {formatDate(essay.createdAt)}, {readingMinutes(essay.body)} min de leitura
            </small>
          </span>
          {review && review.score !== null && <b className="score">{formatScore(review.score)}</b>}
        </div>
        <EssayText body={essay.body} />
        <Link href={`/livro/${book.id}`} className="card about-book">
          <Cover title={book.title} author={book.author} url={book.coverUrl} />
          <span>
            <b>{book.title}</b>
            <small>{book.author}</small>
          </span>
        </Link>
      </article>
    </Screen>
  );
}
