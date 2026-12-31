import Link from "next/link";
import type { ReactNode } from "react";
import { returnBook, setReturnDays } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { LoanTime } from "@/components/lent";
import { LoanTabs } from "@/components/loan-tabs";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { formatDate } from "@/lib/dates";
import { getReturnDays } from "@/lib/lending";
import { borrowerImages, getBorrowed, getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";

/** O livro só abre para quem vê a estante do dono. */
const Mine = ({ href, children }: { href: string | null; children: ReactNode }) =>
  href ? (
    <Link href={href} className="row out-row">
      {children}
    </Link>
  ) : (
    <div className="row out-row">{children}</div>
  );

export default async function Emprestados() {
  const user = await requireUser("/emprestados");
  const [books, borrowed, days, imageOf] = await Promise.all([getShelf(getDb(), user.id), getBorrowed(getDb(), user.id), getReturnDays(getDb(), user.id), borrowerImages(getDb(), user.id)]);
  const away = books
    .flatMap((b) => (b.loan ? [{ ...b, loan: b.loan }] : []))
    // Os que estão comigo já aparecem na lista de baixo.
    .filter((b) => b.loan.borrowerId !== user.id)
    .sort((a, b) => a.loan.lentAt.getTime() - b.loan.lentAt.getTime());

  return (
    <Screen block title="Emprestados" tagline="O que está fora e o que está com você">
      <LoanTabs current="agora" />
      <Sheet title="Prazo dos seus livros" trigger={`Prazo dos seus livros: ${days} ${days === 1 ? "dia" : "dias"}`} triggerClass="button quiet small">
        <ActionForm action={setReturnDays} submit="Salvar">
          <p>Depois desse prazo, quem está com um livro seu vê o aviso para devolver sempre que abre o app. Vale para os empréstimos sem data marcada.</p>
          <label>
            Dias
            <input name="days" type="number" inputMode="numeric" min={1} max={365} required defaultValue={days} />
          </label>
        </ActionForm>
      </Sheet>
      <h2>Fora de casa</h2>
      {away.length === 0 && <p className="empty">Todos os livros estão na estante.</p>}
      <ul className="rows">
        {away.map((b) => (
          <li key={b.id} className="card">
            <Link href={`/livro/${b.id}`} className="row out-row">
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <span className="holder">
                  <Avatar name={b.loan.borrowerName} image={imageOf(b.loan)} tone={b.loan.borrowerId ? "account" : "saved"} />
                  com {b.loan.borrowerName}
                </span>
                {b.loan.recalledAt && <small>Pedido de volta em {formatDate(b.loan.recalledAt)}</small>}
              </span>
              {b.loan.dueOn && <LoanTime lentAt={b.loan.lentAt} dueOn={b.loan.dueOn} />}
            </Link>
            <ActionForm action={returnBook} submit="Voltou para a estante" tone="quiet" hidden={{ bookId: b.id }} />
          </li>
        ))}
      </ul>
      <h2>Comigo</h2>
      {borrowed.length === 0 && <p className="empty">Você não está com livro de ninguém.</p>}
      <ul className="rows">
        {borrowed.map((b) => (
          <li key={b.id} className="card">
            <Mine href={books.some((s) => s.id === b.id) ? `/livro/${b.id}` : null}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <span>de {b.ownerName}</span>
                {b.recalled && <small className="doubt">Pediram de volta</small>}
              </span>
              {b.dueOn && <LoanTime lentAt={b.lentAt} dueOn={b.dueOn} />}
            </Mine>
            <ActionForm action={returnBook} submit="Já devolvi" tone="quiet" hidden={{ bookId: b.id }} />
          </li>
        ))}
      </ul>
    </Screen>
  );
}
