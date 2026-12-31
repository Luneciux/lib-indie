import Link from "next/link";
import { notFound } from "next/navigation";
import { joinQueue, leaveQueue } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AudioPlayer } from "@/components/audio-player";
import { BuyPanel, StoreLinks } from "@/components/buy-panel";
import { Cover } from "@/components/cover";
import { EssayText } from "@/components/essay-text";
import { OpenFromHash } from "@/components/open-from-hash";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { WishButton } from "@/components/wish-button";
import { getDb } from "@/db";
import { friendShelf, friendsOfMine, type FriendBook } from "@/lib/friends";
import { getMyRequests } from "@/lib/lending";
import { formatScore } from "@/lib/review-score";
import { requireUser } from "@/lib/session";
import { titleKey } from "@/lib/title";
import { getWishes } from "@/lib/wishes";

/** Os livros de um amigo: o que leu, quer ler e tem. */
export default async function Amigo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const user = await requireUser(`/amigos/${id}`);
  const friend = (await friendsOfMine(db, user.id)).find((f) => f.id === id);
  if (!friend) notFound();
  const [books, wishes, asked] = await Promise.all([friendShelf(db, user.id, friend), getWishes(db, [user.id, id]), getMyRequests(db, user.id)]);
  const iWant = (title: string) => wishes.some((w) => w.userId === user.id && w.key === titleKey(title));
  const wants = wishes.filter((w) => w.userId === id && !books.some((b) => titleKey(b.title) === w.key));
  const wanted = (b: FriendBook) => wishes.some((w) => w.userId === id && w.key === titleKey(b.title));
  const first = friend.name.split(" ")[0];

  const card = (b: FriendBook) => {
    const pending = b.copyId !== null && asked.includes(b.copyId);
    return (
      <li key={b.id} id={b.id}>
        <Sheet
          title={b.title}
          triggerClass={b.lent && !b.read ? "tile away" : "tile"}
          triggerLabel={[b.title, b.score !== null && `nota ${formatScore(b.score)}`, b.reading && "lendo agora", b.lent && "emprestado", b.owned && "vocês já têm"].filter(Boolean).join(", ")}
          trigger={
            <>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              {b.score !== null && <span className="score">{formatScore(b.score)}</span>}
              {b.lent && !b.read && <span className="lent"><small>emprestado</small></span>}
              {b.reading ? <span className="tag">lendo agora</span> : b.owned && <span className="copies">vocês têm</span>}
              <span className="caption">{b.title}</span>
            </>
          }
        >
          <p className="hint">{[b.author, b.genre].filter(Boolean).join(", ")}</p>
          {b.reviews.map((r) => (
            <div key={r.bookId} className="reviews">
              <article>
                <header>
                  <b>O que {first} achou</b>
                  {r.score !== null && <b className="score">{formatScore(r.score)}</b>}
                </header>
                {r.comment && <p className="notes">{r.comment}</p>}
                {r.hasAudio && <AudioPlayer src={`/api/avaliacao/audio?livro=${r.bookId}&de=${encodeURIComponent(r.userId)}&v=${r.updatedAt.getTime()}`} />}
              </article>
            </div>
          ))}
          {b.essay && (
            <details className="friend-essay">
              <summary>Ler a resenha: {b.essay.title}</summary>
              <EssayText body={b.essay.body} />
            </details>
          )}
          {b.copyId &&
            (pending ? (
              <>
                <p>Você pediu este livro. {first} vê o aviso e marca o empréstimo quando entregar.</p>
                <ActionForm action={leaveQueue} submit="Cancelar o pedido" pendingLabel="Cancelando…" tone="quiet" hidden={{ bookId: b.copyId }} />
              </>
            ) : (
              <>
                {b.lent && <p>Está emprestado agora. O app avisa você quando voltar.</p>}
                <ActionForm action={joinQueue} submit="Pedir emprestado" pendingLabel="Pedindo…" hidden={{ bookId: b.copyId }} />
              </>
            ))}
          <WishButton book={{ title: b.title, author: b.author, coverUrl: b.coverUrl }} on={iWant(b.title)} />
          {!b.owned && <StoreLinks book={b} />}
        </Sheet>
      </li>
    );
  };
  const read = books.filter((b) => b.read);
  const toRead = books.filter((b) => !b.read && wanted(b));
  const rest = books.filter((b) => !b.read && !wanted(b));

  return (
    <Screen block back="/amigos" title={friend.name} tagline="Toque em um livro para ver a nota ou pedir emprestado">
      <OpenFromHash />
      <Link href={`/perfil/${id}`} className="button quiet small profile-link">
        Ver perfil
      </Link>
      {books.length + wants.length === 0 && <p className="empty">Ainda não tem livros aqui.</p>}
      {read.length > 0 && (
        <section className="group">
          <h2>Leu</h2>
          <ul className="shelf">{read.map(card)}</ul>
        </section>
      )}
      {wants.length + toRead.length > 0 && (
        <section className="group">
          <h2>Quer ler</h2>
          <ul className="shelf">
            {toRead.map(card)}
            {wants.map((w) => (
              <li key={w.key}>
                <Sheet
                  title={w.title}
                  triggerClass="tile"
                  triggerLabel={w.title}
                  trigger={
                    <>
                      <Cover title={w.title} author={w.author} url={w.coverUrl} />
                      <span className="caption">{w.title}</span>
                    </>
                  }
                >
                  <BuyPanel book={w} wanted={iWant(w.title)} />
                </Sheet>
              </li>
            ))}
          </ul>
        </section>
      )}
      {rest.length > 0 && (
        <section className="group">
          <h2>{read.length + toRead.length > 0 ? "Também tem" : "Tem"}</h2>
          <ul className="shelf">{rest.map(card)}</ul>
        </section>
      )}
    </Screen>
  );
}
