import Link from "next/link";
import type { ReactNode } from "react";
import { leaveQueue, lendBook, returnBook } from "@/app/actions";
import type { LoanNotices as Notices } from "@/lib/lending";
import { ActionForm } from "./action-form";
import { Cover } from "./cover";

type Book = { id: string; title: string; author: string; coverUrl: string | null };

/** O livro e o que há para fazer com ele. Quem não vê a estante do dono não tem a página do livro para abrir. */
const Due = ({ book, link = true, children }: { book: Book; link?: boolean; children: ReactNode }) => {
  const content = (
    <>
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      <span>{children}</span>
    </>
  );
  return link ? (
    <Link href={`/livro/${book.id}`} className="due">
      {content}
    </Link>
  ) : (
    <div className="due">{content}</div>
  );
};

const days = (n: number) => (n < 1 ? "desde hoje" : n === 1 ? "há 1 dia" : `há ${n} dias`);

/** Livros para devolver, a minha vez na fila e quem quer ler os meus. Ficam na tela até alguém resolver. */
export function LoanNotices({ notices, me }: { notices: Notices; me: string }) {
  return (
    <>
      {notices.returns.map((b) => (
        <section key={b.id} className="card notice urgent">
          <Due book={b} link={false}>
            <h2>{b.recalledBy ? `${b.recalledBy} pediu ${b.title} de volta` : `Hora de devolver ${b.title}`}</h2>
            <small>
              Livro de {b.ownerName}, com você {days(b.days)}
              {b.late && ". Passou do prazo"}
              {b.next && `. ${b.next} está na fila para ler`}
            </small>
          </Due>
          <ActionForm action={returnBook} submit="Já devolvi" tone="quiet" hidden={{ bookId: b.id }} />
        </section>
      ))}
      {notices.turns.map((b) => (
        <section key={b.id} className="card notice">
          <Due book={b} link={!b.friend}>
            <h2>{b.friend || b.asked ? `Você pediu ${b.title} para ${b.ownerName}` : `É a sua vez de ler ${b.title}`}</h2>
            <small>
              {b.friend || b.asked
                ? "O livro está livre. Combine com a pessoa, que marca o empréstimo quando entregar."
                : `Está livre com ${b.ownerName}. Combine com a pessoa, que marca o empréstimo quando entregar.`}
            </small>
          </Due>
          <ActionForm action={leaveQueue} submit="Não quero mais" pendingLabel="Saindo…" tone="quiet" hidden={{ bookId: b.id }} />
        </section>
      ))}
      {notices.wanted.map((b) => (
        <section key={b.id} className="card notice">
          <Due book={b}>
            <h2>
              {b.canLend ? `${b.first} pediu ${b.title} emprestado` : `${b.first} quer ler ${b.title}`}
            </h2>
            <small>{b.more > 0 ? `E mais ${b.more} na fila. ` : ""}{b.holder ? `Agora está ${b.holderId === me ? "com você" : `com ${b.holder}`}.` : b.canLend ? "O livro está em casa. Quando entregar, marque aqui." : "O livro é seu e está em casa."}</small>
          </Due>
          {b.canLend && (
            <div className="answers">
              <ActionForm action={leaveQueue} submit="Agora não" pendingLabel="Um instante…" tone="quiet" hidden={{ bookId: b.id, userId: b.firstId }} />
              <ActionForm action={lendBook} submit="Emprestei" pendingLabel="Um instante…" hidden={{ bookId: b.id, borrower: `user:${b.firstId}` }} />
            </div>
          )}
        </section>
      ))}
    </>
  );
}
