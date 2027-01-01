"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { orderPlanBooks } from "@/app/actions";
import { useCloseSheet } from "./sheet";

/** Um livro que falta ler. Os começados vêm sempre antes dos outros, então cada um só troca de lugar com os do seu grupo. */
export type Movable = { id: string; title: string; started: boolean };

type Mover = { books: Movable[]; on: boolean; picked: Movable | null; pending: boolean; pick: (id: string | null) => void; place: (id: string) => void };
const MoverContext = createContext<Mover | null>(null);

const canMove = (books: Movable[], book: Movable) => books.some((b) => b.id !== book.id && b.started === book.started);

/** Em volta da lista do plano: a pessoa toca em um livro e depois no lugar para onde ele vai. */
export function MoveZone({ planId, books, children }: { planId: string; books: Movable[]; children: ReactNode }) {
  const [on, setOn] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const picked = books.find((b) => b.id === id) ?? null;
  const pick = (next: string | null) => {
    setOn(true);
    setId(next);
    setMessage("");
    setError("");
  };
  const place = (target: string) =>
    start(async () => {
      if (!picked) return;
      const to = books.findIndex((b) => b.id === target);
      const order = books.filter((b) => b.id !== picked.id).map((b) => b.id);
      order.splice(to, 0, picked.id);
      const result = await orderPlanBooks(planId, order).catch(() => ({ error: "Não deu certo. Tente de novo." }));
      setError(result.error ?? "");
      if (result.error) return;
      setMessage(`${picked.title} agora é o ${to + 1}º da fila.`);
      setId(null);
    });
  const first = picked && books.find((b) => b.started === picked.started)!;
  return (
    <MoverContext.Provider value={{ books, on, picked, pending, pick, place }}>
      {children}
      {on && (
        <div className="mover sticky">
          <p role={error ? "alert" : "status"} className={error ? "error" : undefined}>
            {error ? (
              error
            ) : pending ? (
              "Mudando de lugar…"
            ) : picked ? (
              <>
                Toque no lugar para onde vai <b>{picked.title}</b>.
              </>
            ) : (
              message ? `${message} Para mudar outro, toque nele.` : "Toque no livro que vai mudar de lugar."
            )}
          </p>
          <div>
            {picked ? (
              <>
                <button type="button" className="button quiet small" disabled={pending} onClick={() => pick(null)}>
                  Cancelar
                </button>
                {first!.id !== picked.id && (
                  <button type="button" className="button quiet small" disabled={pending} onClick={() => place(first!.id)}>
                    {first === books[0] ? "Ler primeiro" : "Ler em seguida"}
                  </button>
                )}
              </>
            ) : (
              <button type="button" className="button main small" disabled={pending} onClick={() => setOn(false)}>
                Pronto
              </button>
            )}
          </div>
        </div>
      )}
    </MoverContext.Provider>
  );
}

/** Liga a troca de lugar pelo topo da lista. */
export function MoveStart() {
  const mover = useContext(MoverContext)!;
  return mover.on || !mover.books.some((b) => canMove(mover.books, b)) ? null : (
    <button type="button" className="button quiet small" onClick={() => mover.pick(null)}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4" />
      </svg>
      Mudar a ordem
    </button>
  );
}

/** Dentro do painel de um livro: já escolhe ele. */
export function MoveThis({ id }: { id: string }) {
  const mover = useContext(MoverContext)!;
  const close = useCloseSheet();
  const book = mover.books.find((b) => b.id === id);
  return book && canMove(mover.books, book) ? (
    <button
      type="button"
      className="button quiet"
      onClick={() => {
        mover.pick(id);
        close?.();
      }}
    >
      Mudar de lugar
    </button>
  ) : null;
}

/** Enquanto a ordem muda, cobre o cartão: o toque escolhe o livro, ou o lugar, em vez de abrir. */
export function MoveTarget({ id, title }: { id: string; title: string }) {
  const { books, on, picked, pending, pick, place } = useContext(MoverContext)!;
  if (!on) return null;
  const at = books.findIndex((b) => b.id === id);
  const book = books[at];
  if (!book || !canMove(books, book) || (picked && picked.started !== book.started)) return <span className="move-off" aria-hidden />;
  const mine = picked?.id === id;
  return (
    <button
      type="button"
      className={mine ? "move-on picked" : "move-on"}
      disabled={pending}
      aria-pressed={mine}
      aria-label={!picked ? `Mudar ${title} de lugar` : mine ? `Deixar ${title} onde está` : `Pôr ${picked.title} no lugar de ${title}`}
      onClick={() => (!picked ? pick(id) : mine ? pick(null) : place(id))}
    >
      <i aria-hidden>{at + 1}</i>
    </button>
  );
}
