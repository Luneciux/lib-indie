import Link from "next/link";
import { returnBook } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { LoanTabs } from "@/components/loan-tabs";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { formatDate, formatDay, isLate } from "@/lib/dates";
import { getBorrowed, getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Emprestados() {
  const user = await requireUser("/emprestados");
  const [books, borrowed] = await Promise.all([getShelf(getDb(), user.id), getBorrowed(getDb(), user.id)]);
  const away = books
    .flatMap((b) => (b.loan ? [{ ...b, loan: b.loan }] : []))
    // Os que estão comigo já aparecem na lista de baixo.
    .filter((b) => b.loan.borrowerId !== user.id)
    .sort((a, b) => a.loan.lentAt.getTime() - b.loan.lentAt.getTime());

  return (
    <Screen tone="leaf" title="Emprestados" tagline="O que está fora e o que está com você">
      <LoanTabs current="agora" />
      <h2>Fora de casa</h2>
      {away.length === 0 && <p className="empty">Todos os livros estão na estante.</p>}
      <ul className="rows">
        {away.map((b) => (
          <li key={b.id} className="card">
            <Link href={`/livro/${b.id}`} className="row">
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span>
                <b>{b.title}</b>
                <span>com {b.loan.borrowerName}</span>
                <small className={isLate(b.loan.dueOn) ? "doubt" : ""}>
                  {b.loan.dueOn
                    ? `${isLate(b.loan.dueOn) ? "Venceu em" : "Volta até"} ${formatDay(b.loan.dueOn)}`
                    : `Desde ${formatDate(b.loan.lentAt)}`}
                </small>
              </span>
            </Link>
            <ActionForm action={returnBook} submit="Voltou para a estante" tone="quiet" hidden={{ bookId: b.id }} />
          </li>
        ))}
      </ul>
      <h2>Comigo</h2>
      {borrowed.length === 0 && <p className="empty">Você não está com livro de ninguém.</p>}
      <ul className="rows">
        {borrowed.map((b) => (
          <li key={b.id} className="row card">
            <Cover title={b.title} author={b.author} url={b.coverUrl} />
            <span>
              <b>{b.title}</b>
              <span>de {b.ownerName}</span>
              <small className={isLate(b.dueOn) ? "doubt" : ""}>
                {b.dueOn ? `Devolver até ${formatDay(b.dueOn)}` : `Desde ${formatDate(b.lentAt)}`}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
