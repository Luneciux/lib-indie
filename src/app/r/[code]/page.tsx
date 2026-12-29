import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { AudioPlayer } from "@/components/audio-player";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { getDb, isConfigured } from "@/db";
import { coverSrc, isPhotoCover } from "@/lib/covers";
import { answeredIn, formatScore } from "@/lib/review-score";
import { getShared } from "@/lib/shares";
import { stores } from "@/lib/suggestions";

type Props = { params: Promise<{ code: string }> };

const load = cache(async (code: string) => {
  const shared = isConfigured() ? await getShared(getDb(), code) : null;
  if (!shared) return null;
  const { coverUrl } = shared.book;
  // A foto do dono só abre sem conta com o código do link.
  return { ...shared, cover: coverUrl && (isPhotoCover(coverUrl) ? `${coverUrl}?link=${code}` : coverUrl) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shared = await load((await params).code);
  const robots = { index: false };
  if (!shared) return { title: "Link desligado", robots };
  const title = `${shared.from} recomenda ${shared.book.title}`;
  const description = shared.review?.comment.slice(0, 200) || [shared.book.author, shared.book.genre].filter(Boolean).join(", ");
  return { title, description, robots, openGraph: { title, description, ...(shared.cover && { images: [coverSrc(shared.cover)] }) } };
}

/** Um livro recomendado por alguém, para quem não tem conta. */
export default async function Recomendado({ params }: Props) {
  const { code } = await params;
  const shared = await load(code);
  if (!shared)
    return (
      <main className="welcome">
        <h1>Este link não funciona mais</h1>
        <p>Quem mandou desligou o link. Peça outro para a pessoa.</p>
        <Link href="/" className="button main">
          Conhecer o app
        </Link>
      </main>
    );
  const { from, image, book, review, cover } = shared;
  const answered = review ? answeredIn(review.answers, review.questions) : [];
  return (
    <main className="welcome shared">
      <Cover title={book.title} author={book.author} url={cover} natural />
      <h1>{book.title}</h1>
      <p>{[book.author, book.genre].filter(Boolean).join(", ")}</p>
      <section className="card">
        <div className="from">
          <Avatar name={from} image={image} />
          <b>{review ? `O que ${from} achou` : `${from} recomenda este livro`}</b>
          {review && review.score !== null && <b className="score">{formatScore(review.score)}</b>}
        </div>
        {review?.comment && <p className="notes">{review.comment}</p>}
        {review?.hasAudio && <AudioPlayer src={`/api/avaliacao/publica?link=${code}`} />}
        {answered.length > 0 && (
          <dl>
            {answered.map((q) => (
              <div key={q.id}>
                <dt>{q.text}</dt>
                <dd>{q.answer}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <section className="card">
        <h2>Onde encontrar</h2>
        <ul className="menu">
          {stores(book).map((s) => (
            <li key={s.name}>
              <a href={s.url} target="_blank" rel="noreferrer">
                <span>
                  {s.name}
                  <small>{s.hint}</small>
                </span>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <Link href="/" className="button quiet">
        Organizar os meus livros também
      </Link>
    </main>
  );
}
