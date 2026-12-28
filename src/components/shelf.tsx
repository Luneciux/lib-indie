"use client";

import Link from "next/link";
import { useState } from "react";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";

export type ShelfItem = {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  ownerId: string;
  ownerName: string;
  withWhom: string | null;
  late: boolean;
};

const FILTERS = { todos: "Todos", aqui: "Na estante", fora: "Emprestados" } as const;

export function Shelf({ items, owners }: { items: ShelfItem[]; owners: { id: string; name: string }[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<keyof typeof FILTERS>("todos");
  const [owner, setOwner] = useState("");

  const wanted = titleKey(query);
  const shown = items.filter(
    (b) =>
      (!wanted || titleKey(b.title + b.author).includes(wanted)) &&
      (filter === "todos" || (filter === "fora") === Boolean(b.withWhom)) &&
      (!owner || b.ownerId === owner),
  );

  return (
    <>
      <input
        className="search"
        type="search"
        placeholder="Buscar na estante"
        aria-label="Buscar na estante"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="chips">
        {Object.entries(FILTERS).map(([key, label]) => (
          <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key as keyof typeof FILTERS)}>
            {label}
          </button>
        ))}
        {owners.length > 1 && (
          <select value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Dono do livro">
            <option value="">De todos</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="empty">Nenhum livro com esse filtro.</p>
      ) : (
        <ul className="shelf">
          {shown.map((b) => (
            <li key={b.id}>
              <Link
                href={`/livro/${b.id}`}
                aria-label={`${b.title}${b.withWhom ? `, com ${b.withWhom}` : ""}${b.late ? ", atrasado" : ""}`}
              >
                {b.withWhom ? (
                  <span className={b.late ? "gap late" : "gap"}>
                    <b>{b.title}</b>
                    <span className="tag">
                      <small>{b.late ? "atrasado, com" : "está com"}</small>
                      {b.withWhom}
                    </span>
                  </span>
                ) : (
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
