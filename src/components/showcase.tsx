"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { coverSrc } from "@/lib/covers";
import type { CardBook, HomeCard } from "@/lib/home-cards";
import { Cover } from "./cover";
import { Face, RaffleFace, type Draw } from "./home-faces";

export type ShowcaseItem = HomeCard | ({ kind: "livro" } & CardBook);

const WHERE = {
  retro: "/retrospectiva",
  sequencia: "/leitura",
} as const;
/** A luz do topo quando o cartão não tem capa. */
const LIGHT = { retro: "#ffc629", hoje: "#ff6a3d", sequencia: "#ff6a3d", ritmo: "#2f9e6e", sorteio: "#7a50c4" } as const;
const SPIN = 1700;

/** Para onde o cartão leva, como ele se chama e que cor joga no topo da tela. */
function about(item: ShowcaseItem): { href: string; label: string; light: { color: string } | { url: string } } {
  const lit = (book: CardBook) => (book.coverUrl ? { url: coverSrc(book.coverUrl) } : { color: "#93939b" });
  switch (item.kind) {
    case "livro":
      return { href: `/livro/${item.id}`, label: item.title, light: lit(item) };
    case "retro":
      return { href: WHERE.retro, label: `Sua retrospectiva de ${item.year}`, light: { color: LIGHT.retro } };
    case "hoje":
      return { href: `/planos/${item.planId}`, label: `Leitura de hoje, ${item.plan}: ${item.lines.join(", ")}${item.more ? ` e mais ${item.more}` : ""}`, light: { color: LIGHT.hoje } };
    case "sequencia":
      return { href: WHERE.sequencia, label: `${item.days} dias seguidos de leitura`, light: { color: LIGHT.sequencia } };
    case "ritmo":
      return { href: item.bookId ? `/leitura/ritmo?livro=${item.bookId}` : "/leitura/ritmo", label: "Cronometre uma página e descubra em quanto tempo você lê um livro", light: { color: LIGHT.ritmo } };
    case "lembranca":
      return { href: `/livro/${item.book.id}`, label: `${item.top}: ${item.book.title}. ${item.text}`, light: lit(item.book) };
    case "favorito":
      return { href: `/livro/${item.book.id}`, label: `${item.family ? "Favorito da família" : "Seu favorito"} em ${item.month}: ${item.book.title}, nota ${item.score}`, light: lit(item.book) };
    case "sorteio":
      return { href: `/livro/${item.books[0]!.id}`, label: "Sortear a próxima leitura", light: { color: LIGHT.sorteio } };
  }
}

const turned = <T,>(list: T[], by: number) => list.map((_, i) => list[(i + by) % list.length]!);

/** Capas e cartões em roda: um em foco por vez, trocando sozinho. Arrastar ou tocar em outro muda o foco. */
export function Showcase({ items }: { items: ShowcaseItem[] }) {
  const [focus, setFocus] = useState(0);
  const [held, setHeld] = useState(false);
  const [draw, setDraw] = useState<Draw>("fechado");
  /** Quantas vezes já sorteou: cada vez sai o próximo da fila. */
  const [draws, setDraws] = useState(0);
  const from = useRef<number | null>(null);
  const dragged = useRef(false);
  const cards = items.map((given) => (given.kind === "sorteio" ? { ...given, books: turned(given.books, Math.max(0, draws - 1)) } : given)).map((item) => ({ item, key: item.kind === "livro" ? item.id : item.kind, ...about(item) }));
  const count = cards.length;
  const step = (by: number) => setFocus((f) => (f + by + count) % count);

  // Recomeça a contagem a cada troca, também quando foi a pessoa que trocou. O sorteio aberto espera a pessoa ver.
  useEffect(() => {
    if (held || draw !== "fechado" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setFocus((f) => (f + 1) % count), 3600);
    return () => clearTimeout(timer);
  }, [focus, held, count, draw]);

  useEffect(() => {
    if (draw !== "girando") return;
    const timer = setTimeout(() => setDraw("aberto"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SPIN);
    return () => clearTimeout(timer);
  }, [draw]);

  return (
    <div
      className="showcase"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onPointerDown={(e) => {
        from.current = e.clientX;
        dragged.current = false;
      }}
      onPointerUp={(e) => {
        const moved = e.clientX - (from.current ?? e.clientX);
        from.current = null;
        if (Math.abs(moved) < 30) return;
        dragged.current = true;
        if (draw === "aberto") setDraw("fechado");
        step(moved < 0 ? 1 : -1);
      }}
      onPointerCancel={() => (from.current = null)}
    >
      <div className="glow" aria-hidden>
        {cards.map((c, i) => {
          const near = Math.min((i - focus + count) % count, (focus - i + count) % count);
          // Só a capa em foco e as vizinhas, para o celular não carregar todas de uma vez.
          if (near > 1) return null;
          return "url" in c.light ? (
            <img key={c.key} src={c.light.url} alt="" className={near ? undefined : "on"} onError={(e) => (e.currentTarget.style.display = "none")} />
          ) : (
            <span key={c.key} className={near ? undefined : "on"} style={{ background: c.light.color }} />
          );
        })}
      </div>
      {cards.map((c, i) => {
        // Distância até o foco pelo lado mais curto da roda.
        const turn = (i - focus + count) % count;
        const offset = turn > count / 2 ? turn - count : turn;
        const raffle = c.item.kind === "sorteio" ? c.item : null;
        let face: ReactNode;
        if (c.item.kind === "livro") face = <Cover title={c.item.title} author={c.item.author} url={c.item.coverUrl} />;
        else if (c.item.kind === "sorteio") face = <RaffleFace {...c.item} state={draw} />;
        else face = <Face card={c.item} />;
        return (
          <Link
            key={c.key}
            href={c.href}
            aria-label={raffle && draw === "aberto" ? `Saiu ${raffle.books[0]!.title}. Abrir o livro` : c.label}
            draggable={false}
            className={offset === 0 ? "front" : Math.abs(offset) > 2 ? "far" : undefined}
            // As escondidas esperam atrás da última à vista, para não alargar a página.
            style={{ "--o": Math.max(-2, Math.min(2, offset)), "--d": Math.min(3, Math.abs(offset)) } as CSSProperties}
            onClick={(e) => {
              if (dragged.current) e.preventDefault();
              else if (offset !== 0 && e.detail > 0) {
                e.preventDefault();
                if (draw === "aberto") setDraw("fechado");
                setFocus(i);
              } else if (raffle && draw !== "aberto") {
                e.preventDefault();
                if (draw === "girando") return;
                setDraws(draws + 1);
                setDraw("girando");
              }
              dragged.current = false;
            }}
          >
            {face}
          </Link>
        );
      })}
      <p className="sr" role="status">
        {draw === "aberto" && cards.map((c) => (c.item.kind === "sorteio" ? `Saiu ${c.item.books[0]!.title}` : ""))}
      </p>
    </div>
  );
}
