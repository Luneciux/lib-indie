import { notFound } from "next/navigation";
import { AudioPlayer } from "@/components/audio-player";
import { Avatar } from "@/components/avatar";
import { StoreLinks } from "@/components/buy-panel";
import { Cover } from "@/components/cover";
import { OpenFromHash } from "@/components/open-from-hash";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { WishButton } from "@/components/wish-button";
import { getDb } from "@/db";
import { friendsOfMine } from "@/lib/family-links";
import { friendShelf } from "@/lib/recommendations";
import { formatScore } from "@/lib/review-score";
import { requireUser } from "@/lib/session";
import { titleKey } from "@/lib/title";
import { getWishes } from "@/lib/wishes";

/** A estante de uma família amiga ou de um amigo, com o que acharam de cada livro. */
export default async function EstanteAmiga({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/amigos/${id}`);
  const group = (await friendsOfMine(getDb(), user.id)).find((g) => g.id === id);
  if (!group) notFound();
  const [books, wanted] = await Promise.all([friendShelf(getDb(), user.id, group), getWishes(getDb(), [user.id])]);
  const sections = [
    { title: "Com nota", books: books.filter((b) => b.score !== null) },
    { title: "Ainda sem nota", books: books.filter((b) => b.score === null) },
  ];

  return (
    <Screen block back="/amigos" title={group.kind === "familia" ? `Família ${group.name}` : group.name} tagline={group.city || "Toque em um livro para ver o que acharam"}>
      <OpenFromHash />
      {books.length === 0 && <p className="empty">Ainda não tem livros aqui.</p>}
      {sections.map(
        (s) =>
          s.books.length > 0 && (
            <section key={s.title} className="group">
              <h2>{s.title}</h2>
              <ul className="shelf">
                {s.books.map((b) => (
                  <li key={b.id} id={b.id}>
                    <Sheet
                      title={b.title}
                      triggerClass={b.lent ? "tile away" : "tile"}
                      triggerLabel={[b.title, b.score !== null && `nota ${formatScore(b.score)}`, b.lent && "emprestado", b.owned && "vocês já têm"].filter(Boolean).join(", ")}
                      trigger={
                        <>
                          <Cover title={b.title} author={b.author} url={b.coverUrl} />
                          {b.score !== null && <span className="score">{formatScore(b.score)}</span>}
                          {b.lent && <span className="tag">emprestado</span>}
                          {b.owned && <span className="copies">vocês têm</span>}
                          <span className="caption">{b.title}</span>
                        </>
                      }
                    >
                      <p className="hint">{[b.author, b.genre].filter(Boolean).join(", ")}</p>
                      <div className="reviews">
                        {b.reviews.length === 0 && <p>Ninguém de lá avaliou este ainda.</p>}
                        {b.reviews.map((r) => (
                          <article key={r.userId}>
                            <header>
                              <Avatar name={r.name} image={r.image} />
                              <b>{r.name}</b>
                              <b className="score">{formatScore(r.score)}</b>
                            </header>
                            {r.comment && <p className="notes">{r.comment}</p>}
                            {r.hasAudio && (
                              <AudioPlayer src={`/api/avaliacao/audio?livro=${r.bookId}&de=${encodeURIComponent(r.userId)}&v=${r.updatedAt.getTime()}`} />
                            )}
                          </article>
                        ))}
                      </div>
                      <WishButton book={{ title: b.title, author: b.author, coverUrl: b.coverUrl }} on={wanted.some((w) => w.key === titleKey(b.title))} />
                      {!b.owned && <StoreLinks book={b} />}
                    </Sheet>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </Screen>
  );
}
