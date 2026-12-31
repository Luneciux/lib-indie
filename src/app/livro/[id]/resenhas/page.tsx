import Link from "next/link";
import { notFound } from "next/navigation";
import { AudioPlayer } from "@/components/audio-player";
import { Avatar } from "@/components/avatar";
import { Backdrop } from "@/components/backdrop";
import { BookTabs } from "@/components/book-tabs";
import { Cover } from "@/components/cover";
import { Medal } from "@/components/medal";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { badgesOf } from "@/lib/badges";
import { getStats } from "@/lib/checkins";
import { formatDate } from "@/lib/dates";
import { essaysOf, excerpt, readingMinutes } from "@/lib/essays";
import { getBook, householdIds } from "@/lib/library";
import { getCopies, reviewsOf } from "@/lib/reading";
import { answeredIn, average, formatScore } from "@/lib/review-score";
import { requireUser } from "@/lib/session";
import { isSolo } from "@/lib/setup";

/** O que cada pessoa da família achou do livro: a avaliação e a resenha dela. */
export default async function Resenhas({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}/resenhas`);
  const db = getDb();
  const book = await getBook(db, user.id, id);
  if (!book) notFound();
  const [copies, family, solo] = await Promise.all([getCopies(db, user.id, book), householdIds(db, user.id), isSolo(db, user.id)]);
  const ids = copies.map((c) => c.id);
  const [reviews, essays] = await Promise.all([reviewsOf(db, ids, family), essaysOf(db, ids, family)]);
  const people = [...new Map([...essays, ...reviews].map((x) => [x.userId, x])).values()]
    .map(({ userId, name, image }) => ({
      userId,
      name,
      image,
      essay: essays.find((e) => e.userId === userId),
      review: reviews.find((r) => r.userId === userId),
    }))
    // Quem escreveu resenha vem primeiro.
    .sort((a, b) => Number(Boolean(b.essay)) - Number(Boolean(a.essay)));
  const mine = people.find((p) => p.userId === user.id);
  const badge = mine?.essay ? null : badgesOf(await getStats(db, user.id)).find((b) => b.id === "resenhas")!;
  const score = average(reviews.map((r) => r.score));

  return (
    <Screen back={`/livro/${book.id}`} hero={<Backdrop url={book.coverUrl} />}>
      <BookTabs bookId={book.id} current="resenhas" count={essays.length} />
      <section className="essay-top">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <div>
          <h1>{book.title}</h1>
          {book.author && <p>{book.author}</p>}
          {score !== null && (
            <p>
              <b className="score">{formatScore(score)}</b> <small>{solo ? "Sua nota" : "Nota da família"}</small>
            </p>
          )}
        </div>
      </section>
      {!(mine?.essay && mine.review) && (
        <div className="pair">
          {!mine?.essay && (
            <Link href={`/livro/${book.id}/resenha`} className="button main">
              Escrever resenha
            </Link>
          )}
          {!mine?.review && (
            <Link href={`/livro/${book.id}/avaliar`} className="button quiet">
              Dar a minha nota
            </Link>
          )}
        </div>
      )}
      {badge?.next && (
        <p className="nudge">
          <Medal icon={badge.icon} tone={badge.tone} level={0} />
          <span>
            {badge.next - badge.now === 1 ? "Falta uma resenha" : `Faltam ${badge.next - badge.now} resenhas`} para a badge <b>{badge.tiers[badge.level]!.name}</b>
          </span>
        </p>
      )}
      {people.length === 0 && <p className="empty">{solo ? "Você ainda não falou deste livro." : "Ninguém da família falou deste livro ainda."} Escreva a sua resenha, ou conte em um áudio na avaliação.</p>}
      {people.map(({ userId, name, image, essay, review }) => (
        <section key={userId} className="card reviews opinion">
          <header>
            <Link href={`/perfil/${userId}`} className="who">
              <Avatar name={name} image={image} />
              <span>
                <b>{userId === user.id ? "Você" : name}</b>
                <small>{formatDate((essay ?? review)!.updatedAt)}</small>
              </span>
            </Link>
            {review && review.score !== null && <b className="score">{formatScore(review.score)}</b>}
          </header>
          {essay && (
            <Link href={`/livro/${book.id}/resenhas/${encodeURIComponent(userId)}`} className="post">
              <h2>{essay.title}</h2>
              <p>{excerpt(essay.body)}</p>
              <small>Ler a resenha, {readingMinutes(essay.body)} min</small>
            </Link>
          )}
          {review?.comment &&
            (essay ? (
              <details>
                <summary>Ver a opinião rápida</summary>
                <p className="notes">{review.comment}</p>
              </details>
            ) : (
              <p className="notes">{review.comment}</p>
            ))}
          {review?.hasAudio && <AudioPlayer src={`/api/avaliacao/audio?livro=${review.bookId}&de=${encodeURIComponent(userId)}&v=${review.updatedAt.getTime()}`} />}
          {review && Object.keys(review.answers).length > 0 && (
            <details>
              <summary>Ver as respostas</summary>
              <dl>
                {answeredIn(review.answers, review.questions).map((q) => (
                  <div key={q.id}>
                    <dt>{q.text}</dt>
                    <dd>{q.answer}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </section>
      ))}
    </Screen>
  );
}
