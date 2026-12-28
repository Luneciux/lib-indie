"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { coverSrc } from "@/lib/covers";
import {
  applyFilters,
  NO_FILTERS,
  readFilters,
  SORTS,
  STATUSES,
  tally,
  writeFilters,
  type Filters,
  type ShelfItem,
} from "@/lib/shelf-filter";
import { BookTile } from "./book-tile";

type Named = { id: string; name: string };
type Props = { items: ShelfItem[]; owners: Named[]; houses: Named[]; lists: Named[] };

export function Shelf({ items, owners, houses, lists }: Props) {
  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => readFilters(new URLSearchParams(params)));
  const { shown, counts } = applyFilters(items, filters);
  const extras =
    [filters.author, filters.owner, filters.house, filters.list].filter(Boolean).length + Number(filters.status !== "todos");
  const [open, setOpen] = useState(extras > 0);

  // Os filtros ficam no endereço, para voltar de um livro e achar tudo como estava.
  const change = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    const query = writeFilters(next);
    window.history.replaceState(null, "", query ? `/buscar?${query}` : "/buscar");
  };

  const genres = tally(items.map((i) => i.genre));
  const themes = tally(items.flatMap((i) => i.themes));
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
          <label>
            Situação
            <select value={filters.status} onChange={(e) => change({ status: e.target.value as Filters["status"] })}>
              {(Object.keys(STATUSES) as Filters["status"][]).map((key) => (
                <option key={key} value={key}>
                  {STATUSES[key]} ({counts[key]})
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
      {genres.length > 0 && (
        <div className="genres" role="group" aria-label="Gênero">
          {genres.map(({ name, count }) => {
            const cover = items.find((i) => i.genre === name && i.coverUrl)?.coverUrl;
            return (
              <button
                key={name}
                aria-pressed={filters.genre === name}
                onClick={() => change({ genre: filters.genre === name ? "" : name })}
              >
                {cover && <img src={coverSrc(cover)} alt="" loading="lazy" />}
                <span>
                  {name}
                  <small>{count}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {themes.length > 0 && (
        <div className="chips" role="group" aria-label="Tema">
          {themes.map(({ name, count }) => (
            <button
              key={name}
              aria-pressed={filters.theme === name}
              onClick={() => change({ theme: filters.theme === name ? "" : name })}
            >
              {name} <small>{count}</small>
            </button>
          ))}
        </div>
      )}
      <p className="hint" role="status">
        {shown.length} {shown.length === 1 ? "livro" : "livros"}
      </p>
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
              <BookTile book={b} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
