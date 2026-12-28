import { notFound } from "next/navigation";
import { deleteBook, returnBook, updateBook } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { CoverPicker } from "@/components/cover-picker";
import { LendForm } from "@/components/lend-form";
import { ListToggles } from "@/components/list-toggles";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { formatDate, formatDay, isLate } from "@/lib/dates";
import { getBook, getBorrowers, getFamily } from "@/lib/library";
import { getLists } from "@/lib/lists";
import { requireUser } from "@/lib/session";

export default async function Livro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}`);
  const book = await getBook(getDb(), user.id, id);
  if (!book) notFound();
  const [borrowers, lists, family] = await Promise.all([
    getBorrowers(getDb(), user.id, book.ownerId),
    getLists(getDb(), user.id),
    getFamily(getDb(), user.id),
  ]);
  const { loan } = book;

  return (
    <Screen back="/">
      <section className="book">
        <div className="halo">
          <Cover title={book.title} author={book.author} url={book.coverUrl} />
        </div>
        <h1>{book.title}</h1>
        {book.author && <p>{book.author}</p>}
        {(!book.isMine || book.house) && (
          <p className="hint">
            {book.isMine ? "Livro seu" : `Livro de ${book.ownerName}`}
            {book.house && `, ${book.house}`}
          </p>
        )}
        {book.notes && <p className="notes">{book.notes}</p>}
        {book.isMine && <CoverPicker bookId={book.id} current={book.coverUrl} />}
      </section>

      {loan ? (
        <section className={isLate(loan.dueOn) ? "card loan late" : "card loan"}>
          <p>Está com</p>
          <h2>{loan.borrowerName}</h2>
          <dl>
            {loan.house && (
              <>
                <dt>Casa</dt>
                <dd>{loan.house}</dd>
              </>
            )}
            <dt>Desde</dt>
            <dd>{formatDate(loan.lentAt)}</dd>
            {loan.dueOn && (
              <>
                <dt>{isLate(loan.dueOn) ? "Venceu em" : "Volta até"}</dt>
                <dd>{formatDay(loan.dueOn)}</dd>
              </>
            )}
            {loan.contact && (
              <>
                <dt>Contato</dt>
                <dd>{loan.contact}</dd>
              </>
            )}
            {loan.address && (
              <>
                <dt>Endereço</dt>
                <dd>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loan.address)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {loan.address}
                  </a>
                </dd>
              </>
            )}
          </dl>
          <ActionForm action={returnBook} submit="Voltou para a estante" hidden={{ bookId: book.id }} />
        </section>
      ) : (
        <section className="card">
          <h2>Emprestar</h2>
          <LendForm bookId={book.id} groups={borrowers} houses={family?.houses ?? []} />
        </section>
      )}

      <section className="card">
        <h2>Listas</h2>
        <ListToggles
          bookId={book.id}
          lists={lists.map((l) => ({ id: l.id, name: l.name, has: l.books.some((b) => b.id === book.id) }))}
        />
      </section>

      {book.history.length > 0 && (
        <section className="card">
          <h2>Já passou por</h2>
          <ul className="history">
            {book.history.map((h) => (
              <li key={h.id}>
                <b>{h.borrowerName}</b>
                <small>
                  {formatDate(h.lentAt)} a {formatDate(h.returnedAt!)}
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {book.isMine && (
        <div className="more">
          <details>
            <summary>Editar livro</summary>
            <ActionForm action={updateBook} submit="Salvar" hidden={{ bookId: book.id }}>
              <label>
                Título
                <input name="title" defaultValue={book.title} required maxLength={300} />
              </label>
              <label>
                Autor
                <input name="author" defaultValue={book.author} maxLength={300} />
              </label>
              <label>
                Anotações
                <textarea name="notes" defaultValue={book.notes} rows={3} maxLength={2000} />
              </label>
            </ActionForm>
          </details>
          <details>
            <summary>Tirar da biblioteca</summary>
            <p>O livro e o histórico de empréstimos dele serão apagados.</p>
            <ActionForm action={deleteBook} submit="Apagar livro" tone="danger" hidden={{ bookId: book.id }} />
          </details>
        </div>
      )}
    </Screen>
  );
}
