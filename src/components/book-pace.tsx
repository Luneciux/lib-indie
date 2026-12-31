"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { setBookPages } from "@/app/actions";
import type { Pages } from "@/lib/book-pages";
import { bookSeconds, bookTime, daysText, GOOD_SAMPLE, pageTime, perPage, type Daily } from "@/lib/page-clock";
import type { BookPace as Pace } from "@/lib/page-pace";
import { ActionForm } from "./action-form";
import { Sheet } from "./sheet";

/** Quanto tempo a pessoa leva neste livro. Sem medida nenhuma, convida a cronometrar uma página. */
export function BookPace({ bookId, pace: { here, all, pages: stored }, goal }: { bookId: string; pace: Pace; goal: Daily | null }) {
  const [found, setFound] = useState<Pages | null>();
  const pace = here ?? all;
  const missing = pace !== null && stored === undefined;
  useEffect(() => {
    if (!missing) return;
    let gone = false;
    fetch(`/api/paginas?livro=${bookId}`)
      .then(async (r) => (r.ok ? ((await r.json()) as { pages: Pages | null }).pages : null))
      .catch(() => null)
      .then((pages) => gone || setFound(pages));
    return () => {
      gone = true;
    };
  }, [bookId, missing]);
  const pages = stored === undefined ? found : stored;
  const href = `/leitura/ritmo?livro=${bookId}`;

  if (!pace)
    return (
      <section className="card book-pace">
        <h2>Em quanto tempo você lê este livro?</h2>
        <p>Cronometre uma página, e o app calcula o livro inteiro.</p>
        <Link href={href} className="button quiet">
          Cronometrar uma página
        </Link>
      </section>
    );
  return (
    <section className="card book-pace" aria-busy={pages === undefined}>
      <h2>{here ? "Seu tempo neste livro" : "Quanto você deve levar"}</h2>
      {pages && (
        <div>
          <b className="big-score">{bookTime(bookSeconds(pace, pages.count))}</b>
          <small>{daysText(pace, pages.count, goal)}</small>
        </div>
      )}
      <p>
        {here ? `${pageTime(perPage(here))} por página, ${here.pages === 1 ? "medido em 1 página" : `na média de ${here.pages} páginas`}` : `Pela sua média em outras leituras, de ${pageTime(perPage(pace))} por página`}
        {pages ? `. O livro tem ${pages.exact ? "" : "cerca de "}${pages.count} páginas.` : pages === null ? ". Falta saber quantas páginas o livro tem." : "."}
      </p>
      {here && here.pages < GOOD_SAMPLE && <p className="hint">Cronometre mais algumas para a conta ficar melhor.</p>}
      <div className="pace-actions">
        <Link href={href} className="button quiet small">
          {here ? "Cronometrar mais" : "Medir neste livro"}
        </Link>
        {here && (
          <Sheet title="Páginas do livro" trigger={pages ? "Corrigir páginas" : "Dizer quantas páginas"} triggerClass="button quiet small">
            <ActionForm action={setBookPages} submit="Salvar" hidden={{ bookId }}>
              <label>
                Quantas páginas o livro tem
                <input name="pages" type="number" inputMode="numeric" min={1} max={9999} required defaultValue={pages?.count} />
                <small>Está na última página numerada.</small>
              </label>
            </ActionForm>
          </Sheet>
        )}
      </div>
      <p className="hint">Só você vê.</p>
    </section>
  );
}
