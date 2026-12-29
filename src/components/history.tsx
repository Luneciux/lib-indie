"use client";

import Link from "next/link";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";
import { useKept } from "./way-back";

export type HistoryItem = {
  id: string;
  /** Só livros da casa têm página para abrir. */
  bookId: string | null;
  title: string;
  author: string;
  coverUrl: string | null;
  who: string;
  whoKey: string;
  line: string;
  when: string;
  month: string;
  open: boolean;
};

export function History({ items, initialWho }: { items: HistoryItem[]; initialWho: string }) {
  const people = [...new Map(items.map((i) => [i.whoKey, i.who]))].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  const [query, setQuery] = useKept("busca", "");
  const [who, setWho] = useKept("quem", people.some(([key]) => key === initialWho) ? initialWho : "");

  const wanted = titleKey(query);
  const shown = items.filter((i) => (!who || i.whoKey === who) && titleKey(i.title + i.author + i.who).includes(wanted));
  const months = [...new Set(shown.map((i) => i.month))];

  return (
    <>
      <div className="filters">
        <input
          className="search"
          type="search"
          placeholder="Buscar livro ou pessoa"
          aria-label="Buscar livro ou pessoa"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label>
          Pessoa
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Todas</option>
            {people.map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {shown.length === 0 && <p className="empty">Nada no histórico com esse filtro.</p>}
      {months.map((month) => (
        <section key={month} className="group">
          <h2>{month}</h2>
          <ul className="rows">
            {shown
              .filter((i) => i.month === month)
              .map((i) => {
                const content = (
                  <>
                    <Cover title={i.title} author={i.author} url={i.coverUrl} />
                    <span>
                      <b>{i.title}</b>
                      <span>{i.line}</span>
                      <small>{i.when}</small>
                    </span>
                    {i.open && <em className="pill">fora</em>}
                  </>
                );
                return (
                  <li key={i.id}>
                    {i.bookId ? (
                      <Link href={`/livro/${i.bookId}`} className="row">
                        {content}
                      </Link>
                    ) : (
                      <span className="row">{content}</span>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </>
  );
}
