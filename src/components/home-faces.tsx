"use client";

import type { CSSProperties } from "react";
import type { HomeCard } from "@/lib/home-cards";
import { Cover } from "./cover";

type Of<K extends HomeCard["kind"]> = Extract<HomeCard, { kind: K }>;

function RetroFace({ year, books }: Of<"retro">) {
  return (
    <span className="wrapped" aria-hidden>
      <i />
      <span>
        <small>Seu</small>
        <b>{year}</b>
        <small>em livros</small>
      </span>
      <span className="wrapped-fan">
        {books.map((b) => (
          <Cover key={b.id} title={b.title} author={b.author} url={b.coverUrl} />
        ))}
      </span>
    </span>
  );
}

const TodayFace = ({ lines, more, done, total }: Of<"hoje">) => (
  <span className="face face-today" aria-hidden>
    <b>Hoje</b>
    <span className="face-lines">
      {lines.map((l) => (
        <span key={l}>{l}</span>
      ))}
      {more > 0 && <span>e mais {more}</span>}
    </span>
    <span className="face-bar" style={{ "--p": `${(done / total) * 100}%` } as CSSProperties} />
  </span>
);

const StreakFace = ({ days, today }: Of<"sequencia">) => (
  <span className="face face-streak" aria-hidden>
    <svg viewBox="0 0 100 120">
      <path className="flame" d="M52 4c4 22 32 34 32 68a34 34 0 0 1-68 0c0-18 9-28 17-38 1 10 5 15 10 17C42 34 43 18 52 4z" />
      <path className="ember" d="M51 58c2 11 16 17 16 33a17 17 0 0 1-34 0c0-9 5-14 9-19 1 5 3 7 5 8-1-8 0-15 4-22z" />
    </svg>
    <b>{days}</b>
    <small>{today ? "dias seguidos" : "dias. Leia hoje!"}</small>
  </span>
);

const PaceFace = () => (
  <span className="face face-pace" aria-hidden>
    <span className="pace-sheet">
      <i />
      <i />
      <i />
      <i />
      <b>1:42</b>
    </span>
    <b>Em quanto tempo você lê um livro?</b>
    <small>Cronometre uma página</small>
  </span>
);

const MemoryFace = ({ book, top, text }: Of<"lembranca">) => (
  <span className="face face-memory" aria-hidden>
    <b>{top}</b>
    <Cover title={book.title} author={book.author} url={book.coverUrl} />
    <small>{text}</small>
  </span>
);

const FavoriteFace = ({ book, score, month, family }: Of<"favorito">) => (
  <span className="face face-favorite" aria-hidden>
    <i />
    <small>{family ? "Favorito da família" : "Seu favorito"}</small>
    <Cover title={book.title} author={book.author} url={book.coverUrl} />
    <b>{score}</b>
    <small>em {month}</small>
  </span>
);

export function Face({ card }: { card: Exclude<HomeCard, { kind: "sorteio" }> }) {
  switch (card.kind) {
    case "retro":
      return <RetroFace {...card} />;
    case "hoje":
      return <TodayFace {...card} />;
    case "sequencia":
      return <StreakFace {...card} />;
    case "ritmo":
      return <PaceFace />;
    case "lembranca":
      return <MemoryFace {...card} />;
    case "favorito":
      return <FavoriteFace {...card} />;
  }
}

export type Draw = "fechado" | "girando" | "aberto";

/** O dado do que ler: as capas passam depressa e uma fica. A primeira da lista é a sorteada. */
export function RaffleFace({ books, state }: Of<"sorteio"> & { state: Draw }) {
  return (
    <span className={`face face-raffle ${state}`} aria-hidden>
      <span className="reel-strip" style={{ "--n": books.length } as CSSProperties}>
        {books.map((b) => (
          <Cover key={b.id} title={b.title} author={b.author} url={b.coverUrl} />
        ))}
      </span>
      <span className="raffle-lid">
        <b>?</b>
        <small>Sorteie sua próxima leitura</small>
      </span>
      <span className="raffle-note">É este! Abrir</span>
    </span>
  );
}
