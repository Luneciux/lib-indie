"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  applyFilters,
  NO_FILTERS,
  readFilters,
  SORTS,
  STATUSES,
  writeFilters,
  type Filters,
  type ShelfItem,
} from "@/lib/shelf-filter";
import { Cover } from "./cover";

type Named = { id: string; name: string };
type Props = { items: ShelfItem[]; owners: Named[]; houses: Named[]; lists: Named[] };

export function Shelf({ items, owners, houses, lists }: Props) {
  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => readFilters(new URLSearchParams(params)));
  const { shown, counts } = applyFilters(items, filters);
  const extras = [filters.author, filters.owner, filters.house, filters.list].filter(Boolean).length;
  const [open, setOpen] = useState(extras > 0);

  // Os filtros ficam no endereço, para voltar de um livro e achar tudo como estava.
  const change = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    const query = writeFilters(next);
    window.history.replaceState(null, "", query ? `/?${query}` : "/");
  };

  const authors = [...new Set(items.map((i) => i.author).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const picker = (key: "author" | "owner" | "house" | "list", label: string, all: string, options: Named[]) => (
    <label>
      {label}
      <select value={filters[key]} onChange={(e) => change({ [key]: e.target.value })}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="bar">
        <input
          className="search"
          type="search"
          placeholder="Título, autor ou pessoa"
          aria-label="Buscar por título, autor ou pessoa"
          value={filters.q}
          onChange={(e) => change({ q: e.target.value })}
        />
        <button className="toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M4 7h16M7 12h10M10 17h4" />
          </svg>
          Filtros{extras > 0 && ` ${extras}`}
        </button>
      </div>
      {open && (
        <div className="filters">
          <label>
            Ordenar por
            <select value={filters.sort} onChange={(e) => change({ sort: e.target.value as Filters["sort"] })}>
              {Object.entries(SORTS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {picker("author", "Autor", "Todos", authors.map((a) => ({ id: a, name: a })))}
          {lists.length > 0 && picker("list", "Lista", "Todas", lists)}
          {houses.length > 0 && picker("house", "Casa", "Todas", houses)}
          {owners.length > 1 && picker("owner", "Dono", "Todos", owners)}
        </div>
      )}
      <div className="chips" role="group" aria-label="Situação">
        {(Object.keys(STATUSES) as Filters["status"][])
          .filter((key) => key !== "atrasados" || counts.atrasados > 0 || filters.status === key)
          .map((key) => (
            <button key={key} aria-pressed={filters.status === key} onClick={() => change({ status: key })}>
              {STATUSES[key]} <small>{counts[key]}</small>
            </button>
          ))}
      </div>
      {shown.length === 0 ? (
        <div className="empty">
          <p>Nenhum livro com esses filtros.</p>
          <button className="button quiet small" onClick={() => change(NO_FILTERS)}>
            Limpar filtros
          </button>
        </div>
      ) : (
        <ul className="shelf">
          {shown.map((b) => (
            <li key={b.id}>
              <Link
                href={`/livro/${b.id}`}
                className={b.withWhom ? "away" : undefined}
                aria-label={`${b.title}${b.withWhom ? `, com ${b.withWhom}` : ""}${b.late ? ", atrasado" : ""}`}
              >
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
                {b.withWhom && <span className={b.late ? "tag late" : "tag"}>com {b.withWhom}</span>}
                <span className="caption">{b.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
