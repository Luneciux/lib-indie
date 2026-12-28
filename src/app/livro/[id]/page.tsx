import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteBook, returnBook, setPrivacy, updateBook } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Backdrop } from "@/components/backdrop";
import { Cover } from "@/components/cover";
import { CoverPicker } from "@/components/cover-picker";
import { LendForm } from "@/components/lend-form";
import { ListToggles } from "@/components/list-toggles";
import { PdfButton } from "@/components/pdf-button";
import { Screen } from "@/components/screen";
import { Dots, Sheet, type SheetItem } from "@/components/sheet";
import { getDb } from "@/db";
import { formatDate, formatDay, isLate } from "@/lib/dates";
import { GENRES, THEMES } from "@/lib/genres";
import { familyChoices, getBook, getBorrowers, getHousehold } from "@/lib/library";
import { getLists } from "@/lib/lists";
import { requireUser } from "@/lib/session";

const PRIVACY = [
  { value: "aberto", label: "Aberto", hint: "A família vê e pode emprestar" },
  { value: "bloqueado", label: "Bloqueado", hint: "A família vê, mas só você empresta" },
  { value: "escondido", label: "Escondido", hint: "Só você vê, nem a família nem os amigos" },
] as const;

export default async function Livro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}`);
  const book = await getBook(getDb(), user.id, id);
  if (!book) notFound();
  const [borrowers, lists, { families, houses }] = await Promise.all([
    getBorrowers(getDb(), user.id, book.ownerId),
    getLists(getDb(), user.id),
    getHousehold(getDb(), user.id),
  ]);
  const { loan } = book;
  const blocked = book.privacy === "bloqueado" && !book.isMine;
  const privacy = PRIVACY.find((p) => p.value === book.privacy)!;

  const items: SheetItem[] = [
    {
      label: "Listas",
      panel: (
        <ListToggles
          bookId={book.id}
          lists={lists.map((l) => ({ id: l.id, name: l.name, has: l.books.some((b) => b.id === book.id) }))}
        />
      ),
    },
  ];
  if (book.isMine)
    items.push(
      {
        label: "Editar livro",
        hint: "Título, autor, gênero, temas e anotações",
        panel: (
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
              Gênero
              <select name="genre" defaultValue={book.genre}>
                <option value="">Sem gênero</option>
                {GENRES.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Temas</legend>
              <div className="chips wrap">
                {THEMES.map((t) => (
                  <label key={t}>
                    <input type="checkbox" name="themes" value={t} defaultChecked={book.themes.includes(t)} />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              Anotações
              <textarea name="notes" defaultValue={book.notes} rows={3} maxLength={2000} />
            </label>
          </ActionForm>
        ),
      },
      { label: "Trocar capa", panel: <CoverPicker bookId={book.id} current={book.coverUrl} /> },
      {
        label: "Quem pode ver",
        hint: privacy.label,
        panel: (
          <ActionForm action={setPrivacy} submit="Salvar" hidden={{ bookId: book.id }}>
            {PRIVACY.map((p) => (
              <label key={p.value} className="check">
                <input type="radio" name="privacy" value={p.value} defaultChecked={p.value === book.privacy} />
                <span>
                  {p.label}
                  <small>{p.hint}</small>
                </span>
              </label>
            ))}
          </ActionForm>
        ),
      },
      {
        label: "Tirar da biblioteca",
        danger: true,
        panel: (
          <>
            <p>O livro e o histórico de empréstimos dele serão apagados.</p>
            <ActionForm action={deleteBook} submit="Apagar livro" tone="danger" hidden={{ bookId: book.id }} />
          </>
        ),
      },
    );

  return (
    <Screen
      back="/"
      hero={<Backdrop url={book.coverUrl} />}
      menu={<Sheet title={book.title} trigger={<Dots />} triggerLabel="Opções do livro" items={items} />}
    >
      <section className="book">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <h1>{book.title}</h1>
        {book.author && <p>{book.author}</p>}
        {(!book.isMine || book.house) && (
          <p className="hint">
            {book.isMine ? "Livro seu" : `Livro de ${book.ownerName}`}
            {book.house && `, ${book.house}`}
          </p>
        )}
        {(book.genre || book.themes.length > 0 || book.privacy !== "aberto") && (
          <div className="chips wrap">
            {book.privacy !== "aberto" && <span>{privacy.label}</span>}
            {book.genre && <Link href={`/buscar?genre=${encodeURIComponent(book.genre)}`}>{book.genre}</Link>}
            {book.themes.map((t) => (
              <Link key={t} href={`/buscar?theme=${encodeURIComponent(t)}`}>
                {t}
              </Link>
            ))}
          </div>
        )}
        {book.notes && <p className="notes">{book.notes}</p>}
      </section>

      <div className="actions">
        {!loan && !blocked && (
          <Sheet title="Emprestar" trigger="Emprestar" triggerClass="button main">
            <LendForm bookId={book.id} ownerId={book.ownerId} groups={borrowers} families={familyChoices(families, houses)} />
          </Sheet>
        )}
        <PdfButton bookId={book.id} />
      </div>
      {!loan && blocked && <p className="empty">{book.ownerName} bloqueou este livro. Só o dono pode emprestar.</p>}

      {loan && (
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
      )}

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
    </Screen>
  );
}
