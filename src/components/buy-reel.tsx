"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ToBuy } from "@/lib/suggestions";
import { sameWork, titleKey } from "@/lib/title";
import { BuyPanel } from "./buy-panel";
import { Cover } from "./cover";
import { LoadMore } from "./more-list";
import { Sheet } from "./sheet";
import { useKept } from "./way-back";

type Loaded = { books: ToBuy[]; pages: number; more: boolean };

type Work = { title: string; author: string };

/** Sugestões de compra, com busca pronta nas lojas. Na tela inicial é uma fileira. Com `grid`, a parte de baixo de Descobrir. */
export function BuyReel({ wanted, grid }: { /** O que já está em Quero ler. */ wanted: Work[]; grid?: boolean }) {
  const [loaded, setLoaded] = useKept<Loaded | null>("comprar", null);
  const [state, setState] = useState<"" | "busy" | "error">("");
  const asked = useRef(false);

  const load = async (page: number) => {
    setState("busy");
    try {
      const response = await fetch(`/api/sugestoes?pagina=${page}`);
      if (!response.ok) throw new Error();
      const { books, more } = (await response.json()) as { books: ToBuy[]; more: boolean };
      setLoaded((now) => {
        // A pessoa voltou para a tela, e a fileira dela já estava guardada.
        if ((now?.pages ?? 0) > page) return now;
        const before = now?.books ?? [];
        return { books: [...before, ...books.filter((b) => !before.some((x) => titleKey(x.title) === titleKey(b.title)))], pages: page + 1, more };
      });
      setState("");
    } catch {
      setState("error");
    }
  };
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void load(0);
  });

  if (loaded ? !loaded.books.length : state === "error") return null;
  return (
    <section className={grid ? "discover" : "reel"} aria-busy={!loaded}>
      {grid ? (
        <h2>Sugestões para você</h2>
      ) : (
        <Link href="/descobrir">
          <h2>Para comprar</h2>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      )}
      <ul className={grid ? "shelf" : undefined}>
        {loaded
          ? loaded.books.map((b) => (
              <li key={`${b.title}|${b.author}`}>
                <Sheet
                  title={b.title}
                  triggerClass="tile"
                  triggerLabel={`${b.title}, ${b.author}. ${b.why}`}
                  trigger={
                    <>
                      <Cover title={b.title} author={b.author} url={b.coverUrl} />
                      <span className="caption">{b.title}</span>
                      <small>{b.why}</small>
                    </>
                  }
                >
                  <BuyPanel book={b} wanted={wanted.some((w) => sameWork(w, b))} />
                </Sheet>
              </li>
            ))
          : [0, 1, 2, 3, 4].map((i) => (
              <li key={i} aria-hidden>
                <span className="ghost" />
              </li>
            ))}
        {loaded?.more && <LoadMore label={grid ? "Sugestões" : "Para comprar"} busy={state === "busy"} onClick={() => load(loaded.pages)} />}
      </ul>
      {loaded && state === "error" && (
        <p className="error" role="alert">
          O catálogo não respondeu. Toque em Carregar mais de novo.
        </p>
      )}
    </section>
  );
}
