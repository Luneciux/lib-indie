"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { addPlanBooks, findPlanPages, orderPlanBooks } from "@/app/actions";
import { BookChooser, type Candidate } from "./book-chooser";
import { useCloseSheet } from "./sheet";

/** Procura sozinho as páginas dos livros do plano, alguns por vez. */
export function PageHunter({ planId, left }: { planId: string; left: number }) {
  const running = useRef(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!left || running.current) return;
    running.current = true;
    setActive(true);
    const work = async () => {
      try {
        while ((await findPlanPages(planId)).left > 0);
      } catch {
        // Sem conexão: continua na próxima visita.
      }
      running.current = false;
      setActive(false);
    };
    void work();
  }, [planId, left]);
  return active && left > 0 ? (
    <p className="hint" role="status">
      Procurando quantas páginas cada livro tem, {left === 1 ? "falta 1" : `faltam ${left}`}. As datas se ajustam no fim.
    </p>
  ) : null;
}

/** Muda um livro de lugar na fila. */
export function MoveButtons({ planId, order, id }: { planId: string; order: string[]; id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const at = order.indexOf(id);
  const move = (to: number) =>
    start(async () => {
      const next = order.filter((x) => x !== id);
      next.splice(to, 0, id);
      setError((await orderPlanBooks(planId, next)).error ?? "");
    });
  return (
    <>
      <div className="pair">
        <button type="button" className="button quiet small" disabled={pending || at <= 0} onClick={() => move(0)}>
          Ler primeiro
        </button>
        <button type="button" className="button quiet small" disabled={pending || at <= 0} onClick={() => move(at - 1)}>
          Subir
        </button>
        <button type="button" className="button quiet small" disabled={pending || at >= order.length - 1} onClick={() => move(at + 1)}>
          Descer
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** Põe mais livros em um plano que já existe. */
export function AddPlanBooks({ planId, books }: { planId: string; books: Candidate[] }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const close = useCloseSheet();
  const save = () =>
    start(async () => {
      const list = books.filter((b) => chosen.includes(b.key)).map(({ title, author, coverUrl, bookId }) => ({ title, author, coverUrl, bookId }));
      const result = await addPlanBooks(planId, list);
      if (result.error) setError(result.error);
      else close?.();
    });
  return (
    <>
      <BookChooser books={books} chosen={chosen} onChange={setChosen} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="sheet-save">
        <button type="button" className="button main" disabled={pending || !chosen.length} onClick={save}>
          {pending ? "Salvando…" : chosen.length ? `Pôr ${chosen.length} no plano` : "Escolha os livros"}
        </button>
      </div>
    </>
  );
}
