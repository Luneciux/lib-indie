"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { markBook, setWish } from "@/app/actions";
import type { Mark } from "@/lib/book-taste";
import type { Row, RowBook } from "@/lib/reader-rows";
import type { ToBuy } from "@/lib/suggestions";
import { sameWork, titleKey } from "@/lib/title";
import { BuyPanel } from "./buy-panel";
import { Cover } from "./cover";
import { Sheet } from "./sheet";
import { PlaceTag } from "./wish-tile";

type Said = { row: string; text: string; undo?: () => void; bad?: boolean };
type Props = { rows: Row[]; /** O que já está em Quero ler e o que já foi recusado ou pedido: o catálogo não sabe. */ wanted: { title: string; author: string }[]; marks: Mark[] };

const FAIL = "Não deu certo. Tente de novo.";
const CATALOG = "catalogo";

/** As fileiras do perfil de leitor. Elas ficam como estão enquanto a pessoa toca, e a conta nova aparece na próxima visita. */
export function ReaderRows({ rows: initial, wanted, marks }: Props) {
  const [rows, setRows] = useState(initial);
  const [said, setSaid] = useState<Said | null>(null);
  const [loading, setLoading] = useState(true);
  const [, start] = useTransition();
  const asked = useRef(false);

  // Os que ninguém da família tem vêm do catálogo, que pode demorar. Se ele não responder, ficam só as outras fileiras.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    fetch("/api/sugestoes?pagina=0")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(({ books }: { books: ToBuy[] }) =>
        setRows((now) => {
          const here = new Set(now.flatMap((r) => r.books.map((b) => titleKey(b.title))));
          const fresh = books
            .filter((b) => !here.has(titleKey(b.title)))
            .map((b): RowBook => ({ ...b, genre: b.genre ?? "", place: "fora", wanted: wanted.some((w) => sameWork(w, b)), more: marks.some((m) => m.more && sameWork(m, b)) }));
          return fresh.length ? [...now, { id: CATALOG, title: "Para conhecer", books: fresh }] : now;
        }),
      )
      .catch(() => {})
      .finally(() => setLoading(false));
  });

  const change = (row: string, work: (books: RowBook[]) => RowBook[]) => setRows((all) => all.map((r) => (r.id === row ? { ...r, books: work(r.books) } : r)));
  const patch = (row: string, book: RowBook, now: Partial<RowBook>) => change(row, (all) => all.map((b) => (b.title === book.title ? { ...b, ...now } : b)));
  const ask = <T extends { error?: string }>(row: string, work: () => Promise<T>, back: () => void, done: (result: T) => void = () => {}) =>
    start(async () => {
      const result = await work().catch(() => ({ error: FAIL }) as T);
      if (!result.error) return done(result);
      back();
      setSaid({ row, text: result.error, bad: true });
    });

  const wish = (row: string, book: RowBook) => {
    const on = !book.wanted;
    patch(row, book, { wanted: on });
    setSaid({ row, text: on ? `${book.title} foi para Quero ler.` : `${book.title} saiu de Quero ler.` });
    ask(row, () => setWish({ title: book.title, author: book.author, coverUrl: book.coverUrl }, on), () => patch(row, book, { wanted: !on }));
  };
  const more = (row: string, book: RowBook) => {
    const on = !book.more;
    patch(row, book, { more: on });
    setSaid({ row, text: on ? "Procurando parecidos…" : `${book.title} não puxa mais as sugestões.` });
    const shown = rows.flatMap((r) => r.books.map((b) => titleKey(b.title)));
    ask(row, () => markBook(book, on || null, shown), () => patch(row, book, { more: !on }), ({ books = [] }) => {
      if (!on) return;
      change(row, (all) => all.flatMap((b) => (b.title === book.title ? [b, ...books.filter((n) => !all.some((x) => x.title === n.title))] : [b])));
      setSaid({ row, text: books.length ? `${books.length === 1 ? "Um parecido entrou" : `${books.length} parecidos entraram`} logo depois de ${book.title}.` : "Anotado. As próximas sugestões seguem este gosto." });
    });
  };
  const no = (row: string, book: RowBook) => {
    const at = rows.find((r) => r.id === row)!.books.findIndex((b) => b.title === book.title);
    const back = () => change(row, (all) => (all.some((b) => b.title === book.title) ? all : [...all.slice(0, at), { ...book, more: false }, ...all.slice(at)]));
    change(row, (all) => all.filter((b) => b.title !== book.title));
    const undo = () => {
      back();
      setSaid(null);
      ask(row, () => markBook(book, null), () => change(row, (all) => all.filter((b) => b.title !== book.title)));
    };
    setSaid({ row, text: `${book.title} saiu das sugestões.`, undo });
    ask(row, () => markBook(book, false), back);
  };

  if (!rows.length && !loading) return null;
  return (
    <div className="taste-rows">
      <p className="hint">Joinha traz mais livros assim. Joinha para baixo tira o livro das sugestões.</p>
      {rows.map((r) => (
        <section key={r.id} className="reel">
          <h3>{r.title}</h3>
          <ul>
            {r.books.map((b) => (
              <li key={`${b.title}|${b.author}`} className="taste-tile">
                <Tile book={b} onWish={(on) => patch(r.id, b, { wanted: on })} />
                <button type="button" className="mark" aria-pressed={b.wanted} aria-label={`Quero ler ${b.title}`} title="Quero ler" onClick={() => wish(r.id, b)}>
                  <svg viewBox="0 0 24 24" aria-hidden>
                    <path d="M7 4h10v16l-5-4-5 4z" />
                  </svg>
                </button>
                <span className="votes">
                  <button type="button" aria-pressed={b.more} aria-label={`Mais assim: ${b.title}`} title="Mais assim" onClick={() => more(r.id, b)}>
                    <Thumb />
                  </button>
                  <button type="button" className="down" aria-label={`Não é pra mim: ${b.title}`} title="Não é pra mim" onClick={() => no(r.id, b)}>
                    <Thumb />
                  </button>
                </span>
              </li>
            ))}
            {!r.books.length && <li className="hint all-gone">Você já viu todos desta fileira. Na próxima visita tem outros.</li>}
          </ul>
          {said?.row === r.id && (
            <p className={said.bad ? "error said" : "hint said"} role={said.bad ? "alert" : "status"}>
              {said.text}
              {said.undo && (
                <button type="button" className="link" onClick={said.undo}>
                  Desfazer
                </button>
              )}
            </p>
          )}
        </section>
      ))}
      {loading && (
        <section className="reel" aria-busy>
          <h3>Para conhecer</h3>
          <ul>
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i} aria-hidden>
                <span className="ghost" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const Thumb = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M7 11v9H4v-9zM7 11l4-7c1.6 0 2.5 1.1 2.2 2.6L12.7 10H18c1.3 0 2.2 1.2 1.9 2.4l-1.5 6c-.2.9-1 1.6-2 1.6H7" />
  </svg>
);

/** Na estante, abre a página do livro. Fora dela, as lojas. */
function Tile({ book, onWish }: { book: RowBook; onWish: (on: boolean) => void }) {
  const content = (
    <>
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      <PlaceTag place={book.place} />
      <span className="caption">{book.title}</span>
      <small>{book.why}</small>
    </>
  );
  return book.href ? (
    <Link href={book.href} className="tile">
      {content}
    </Link>
  ) : (
    <Sheet title={book.title} triggerClass="tile" triggerLabel={`${book.title}, ${book.author}. ${book.why}`} trigger={content}>
      <BuyPanel book={book} wanted={book.wanted} onWish={onWish} />
    </Sheet>
  );
}

/** Tudo o que ela já disse das sugestões, para mudar de ideia. */
export function MarksList({ marks }: { marks: Mark[] }) {
  const [gone, setGone] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const left = marks.filter((m) => !gone.includes(m.key));
  const undo = (m: Mark) =>
    start(async () => {
      const result = await markBook(m, null).catch(() => ({ error: FAIL }));
      setError(result.error ?? "");
      if (!result.error) setGone((all) => [...all, m.key]);
    });
  const list = (title: string, some: Mark[]) =>
    some.length > 0 && (
      <>
        <h3>{title}</h3>
        <ul className="marks">
          {some.map((m) => (
            <li key={m.key}>
              <span>
                {m.title}
                {m.author && <small>{m.author}</small>}
              </span>
              <button type="button" className="link" disabled={pending} aria-label={`Desfazer: ${m.title}`} onClick={() => undo(m)}>
                Desfazer
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <>
      {list("Mais assim", left.filter((m) => m.more))}
      {list("Não é pra mim", left.filter((m) => !m.more))}
      {!left.length && <p className="hint">Tudo desfeito. As sugestões voltam a contar só com o resto do seu perfil.</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
