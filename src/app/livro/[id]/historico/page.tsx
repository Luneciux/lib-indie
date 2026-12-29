import Link from "next/link";
import { notFound } from "next/navigation";
import { clearBookHistory } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Backdrop } from "@/components/backdrop";
import { BookTabs } from "@/components/book-tabs";
import { Cover } from "@/components/cover";
import { Medal } from "@/components/medal";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getBookStory, STORY_ICONS } from "@/lib/book-story";
import { formatDay, today } from "@/lib/dates";
import { essaysOf } from "@/lib/essays";
import { getBook, householdIds } from "@/lib/library";
import { getCopies } from "@/lib/reading";
import { requireUser } from "@/lib/session";

/** A história da pessoa com o livro, do mais novo para o mais antigo, e o botão de apagar tudo. */
export default async function Historico({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}/historico`);
  const db = getDb();
  const book = await getBook(db, user.id, id);
  if (!book) notFound();
  const [story, copies, family] = await Promise.all([getBookStory(db, user.id, book), getCopies(db, user.id, book), householdIds(db, user.id)]);
  const essays = await essaysOf(db, copies.map((c) => c.id), family);
  const days = [...new Set(story.items.map((i) => i.day))];
  const { clear } = story;
  return (
    <Screen back={`/livro/${book.id}`} hero={<Backdrop url={book.coverUrl} />}>
      <BookTabs bookId={book.id} current="historico" count={essays.length} />
      <section className="essay-top">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <div>
          <h1>{book.title}</h1>
          {book.author && <p>{book.author}</p>}
          {story.totals.length > 0 && <p>{story.totals.join(", ")}</p>}
        </div>
      </section>
      {story.items.length === 0 ? (
        <p className="empty">Nada por aqui ainda. Quando você ler, avaliar ou usar o cronômetro com este livro, aparece aqui.</p>
      ) : (
        <ol className="card story">
          {days.map((day) => (
            <li key={day}>
              <h2>{day === today() ? "Hoje" : formatDay(day)}</h2>
              <ul>
                {story.items
                  .filter((i) => i.day === day)
                  .map((i) => (
                    <li key={i.key}>
                      <svg viewBox="0 0 24 24" aria-hidden>
                        <path d={STORY_ICONS[i.icon]} />
                      </svg>
                      <span>
                        <b>{i.href ? <Link href={i.href}>{i.title}</Link> : i.title}</b>
                        {i.detail && <small>{i.detail}</small>}
                        {i.note && <q>{i.note}</q>}
                        {i.won?.map((w) => (
                          <span key={w.key} className="won-now">
                            <Medal icon={w.icon} tone={w.tone} />
                            Ganhou a badge {w.name}
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
      <p className="hint">Só você vê esta página.</p>
      {clear && (
        <Sheet title="Limpar histórico" trigger="Limpar histórico deste livro" triggerClass="button danger">
          <p>
            Apaga o que você fez com <b>{book.title}</b>. Não dá para desfazer.
          </p>
          {clear.list.length > 0 && <p>Sai: {clear.list.join(", ")}.</p>}
          {(clear.points > 0 || clear.badges.length > 0) && (
            <p>
              Você perde {clear.points > 0 && `${clear.points.toLocaleString("pt-BR")} ${clear.points === 1 ? "ponto" : "pontos"}`}
              {clear.points > 0 && clear.badges.length > 0 && " e "}
              {clear.badges.length > 0 && `${clear.badges.length === 1 ? "o nível atual da badge" : "o nível atual das badges"} ${clear.badges.map((b) => b.name).join(", ")}`}.
            </p>
          )}
          <ActionForm action={clearBookHistory} submit="Apagar o meu histórico" pendingLabel="Apagando…" tone="danger" hidden={{ bookId: book.id }}>
            {clear.review && (
              <label className="check">
                <input type="checkbox" name="review" defaultChecked />
                <span>
                  Apagar também a minha nota
                  <small>Com o áudio e o comentário. Se ela ficar, o livro continua como lido.</small>
                </span>
              </label>
            )}
            {clear.essay && (
              <label className="check">
                <input type="checkbox" name="essay" defaultChecked />
                <span>Apagar também a minha resenha</span>
              </label>
            )}
            <p className="hint">O livro continua na estante e nas listas. Os empréstimos e o que outras pessoas fizeram não mudam.</p>
          </ActionForm>
        </Sheet>
      )}
    </Screen>
  );
}
