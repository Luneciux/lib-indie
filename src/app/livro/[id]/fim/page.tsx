import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Backdrop } from "@/components/backdrop";
import { Cover } from "@/components/cover";
import { Medal } from "@/components/medal";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { formatDay, today } from "@/lib/dates";
import { getMarks } from "@/lib/book-taste";
import { getFinish } from "@/lib/finish";
import { getBook } from "@/lib/library";
import { getCopies, getMyReads, reviewsOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";
import { getShelfItems } from "@/lib/shelf-items";
import { nextReads } from "@/lib/suggestions";
import { getTaste } from "@/lib/taste";
import { sameWork } from "@/lib/title";
import { getWishList } from "@/lib/wishes";

const SPARKS = ["--main", "--sky", "--yellow", "--leaf", "--lilac", "--coral", "--pink"];

/** A festa de quem acabou um livro. Avaliar vem depois, se a pessoa quiser. */
export default async function Fim({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}/fim`);
  const db = getDb();
  const book = await getBook(db, user.id, id);
  if (!book) notFound();
  const finish = await getFinish(db, user.id, book);
  if (!finish) redirect(`/livro/${id}`);
  const [copies, { items }, reads, taste, wishes, marks] = await Promise.all([
    getCopies(db, user.id, book),
    getShelfItems(db, user.id),
    getMyReads(db, user.id),
    getTaste(db, user.id),
    getWishList(db, user.id),
    getMarks(db, user.id),
  ]);
  const [mine] = await reviewsOf(db, copies.map((c) => c.id), [user.id]);
  // O que a pessoa já queria ler vem primeiro, se estiver livre.
  const wanted = items.filter((i) => wishes.some((w) => w.bookId === i.id) && (!i.withWhom || i.withMe) && !reads.some((r) => r.bookId === i.id)).map((i) => ({ ...i, why: "Você quer ler" }));
  const next = [...wanted, ...nextReads(items, reads, taste, marks).filter((n) => !wanted.some((w) => sameWork(w, n)))].slice(0, 3);
  const numbers = [
    { n: finish.days, label: finish.days === 1 ? "dia de leitura" : "dias de leitura" },
    { n: finish.minutes, label: finish.minutes === 1 ? "minuto" : "minutos" },
    { n: finish.pages, label: finish.pages === 1 ? "página" : "páginas" },
    { n: finish.streak, label: finish.streak === 1 ? "dia seguido" : "dias seguidos" },
  ].filter((x) => x.n > 0);

  return (
    <Screen back={`/livro/${id}`} hero={<Backdrop url={book.coverUrl} />}>
      <section className="finish">
        <div className="finish-cover">
          <span className="sparks" aria-hidden>
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ "--a": `${(360 / 14) * i}deg`, "--tone": `var(${SPARKS[i % SPARKS.length]})` } as React.CSSProperties} />
            ))}
          </span>
          <Cover title={book.title} author={book.author} url={book.coverUrl} natural />
        </div>
        <h1>Você terminou!</h1>
        <p>
          {book.title}
          {finish.day !== today() && <small>Em {formatDay(finish.day)}</small>}
        </p>
        {finish.points > 0 && <p className="finish-points">+{finish.points} XP</p>}
        <ul className="finish-numbers">
          {numbers.map((x) => (
            <li key={x.label}>
              <b>{x.n.toLocaleString("pt-BR")}</b>
              <small>{x.label}</small>
            </li>
          ))}
        </ul>
        {finish.badges.length > 0 && (
          <>
            <h2>{finish.badges.length === 1 ? "Você ganhou uma badge" : `Você ganhou ${finish.badges.length} badges`}</h2>
            <ul className="won">
              {finish.badges.map((b) => (
                <li key={b.key}>
                  <Medal icon={b.icon} tone={b.tone} />
                  <b>{b.name}</b>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="answers">
          <Link href="/" className="button quiet">
            {mine ? "Ir para o início" : "Agora não"}
          </Link>
          <Link href={`/livro/${id}/avaliar`} className="button main">
            {mine ? "Mudar a nota" : "Avaliar"}
          </Link>
        </div>
      </section>
      {next.length > 0 && (
        <section className="reel">
          <h2>E agora, o próximo?</h2>
          <ul className="now">
            {next.map((b) => (
              <li key={b.id}>
                <Link href={`/livro/${b.id}`} className="card now-card">
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                  <span>
                    <b>{b.title}</b>
                    <small>{b.author}</small>
                    <small className="why">{b.why}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
