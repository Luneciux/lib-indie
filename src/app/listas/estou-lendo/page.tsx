import Link from "next/link";
import { finishReading, startMany, stopReading } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { ListPicker } from "@/components/list-picker";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { formatDate } from "@/lib/dates";
import { getSources } from "@/lib/list-sources";
import { getReadShelf, readingOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

/** O que estou lendo agora. Terminar leva para a avaliação, que pode ficar para depois. */
export default async function EstouLendo() {
  const user = await requireUser("/listas/estou-lendo");
  const shelf = await getReadShelf(getDb(), user.id);
  const books = readingOf(shelf);
  const others = shelf.filter((b) => !b.reading).map(({ id, title, author, coverUrl }) => ({ id, title, author, coverUrl }));
  const sources = await getSources(getDb(), user.id, others, "estou-lendo");
  return (
    <Screen block back="/listas" title="Estou lendo" tagline={`${books.length} ${books.length === 1 ? "livro" : "livros"}`}>
      {books.length > 0 && (
        <ul className="reading-list">
          {books.map((b) => (
            <li key={b.id} className="card">
              <Link href={`/livro/${b.readingId}`} aria-label={b.title}>
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
              </Link>
              <div>
                <span>
                  <b>{b.title}</b>
                  <small>{b.author}</small>
                  <small>Desde {formatDate(b.since!)}</small>
                </span>
                <div className="pair">
                  <ActionForm action={finishReading} submit="Terminei" pendingLabel="Um instante…" hidden={{ bookId: b.readingId! }} />
                  <Sheet title={b.title} trigger={<Dots />} triggerLabel={`Opções de ${b.title}`}>
                    <p>Parou de ler? O livro sai desta lista sem contar como lido.</p>
                    <ActionForm action={stopReading} submit="Parei de ler" tone="quiet" hidden={{ bookId: b.readingId! }} />
                  </Sheet>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {shelf.length === 0 ? (
        <Link href="/adicionar" className="button main">
          Adicionar um livro
        </Link>
      ) : (
        <ListPicker add={startMany} startOpen={books.length === 0} books={others} sources={sources} />
      )}
    </Screen>
  );
}
