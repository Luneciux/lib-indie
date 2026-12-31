"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  applyFilters,
  groupCopies,
  groupHouses,
  NO_FILTERS,
  readFilters,
  SORTS,
  STATUSES,
  tally,
  writeFilters,
  type Filters,
  type ShelfItem,
  type ShelfWork,
} from "@/lib/shelf-filter";
import { groupKin } from "@/lib/shelf-groups";
import { useKept } from "./way-back";
import { BookTile } from "./book-tile";

type Named = { id: string; name: string };
type Props = { items: ShelfItem[]; owners: Named[]; houses: Named[]; lists: Named[] };

const Tiles = ({ works }: { works: ShelfWork[] }) => (
  <ul className="shelf">
    {works.map((b) => (
      <li key={b.id}>
        <BookTile book={b} />
      </li>
    ))}
  </ul>
);

const KINDS = { box: "Box", colecao: "Coleção", serie: "Série", autor: "Autor", resto: "" };
const VIEWS = [
  { sort: "grupos", label: "Por autor e série" },
  { sort: "titulo", label: "Alfabético" },
] as const;

/** Os livros de uma casa, em grupos ou um atrás do outro. */
function Books({ works, grouped }: { works: ShelfWork[]; grouped: boolean }) {
  const groups = grouped ? groupKin(works) : [];
  if (groups.every((g) => g.kind === "resto")) return <Tiles works={works} />;
  return (
    <div className="kins">
      {groups.map((g) => (
        <section key={g.key} className={g.works.length > 3 || g.kind === "resto" ? "kin wide" : g.works.length === 3 ? "kin three" : "kin"}>
          <h3>
            {g.name}{" "}
            <small>{[KINDS[g.kind], `${g.works.length} ${g.works.length === 1 ? "livro" : "livros"}`].filter(Boolean).join(", ")}</small>
          </h3>
          <Tiles works={g.works} />
        </section>
      ))}
    </div>
  );
}

export function Shelf({ items, owners, houses, lists }: Props) {
  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => readFilters(new URLSearchParams(params)));
  const { shown, counts } = applyFilters(items, filters);
  const works = groupCopies(shown);
  // Com livros de uma casa só, o nome dela não ajuda em nada.
  const split = groupHouses(items, houses).length > 1;
  const extras =
    [filters.author, filters.owner, filters.house, filters.list].filter(Boolean).length + Number(filters.status !== "todos");
  const [open, setOpen] = useKept("filtros", extras > 0);
  const [closed, setClosed] = useKept<string[]>("fechadas", []);
  const grouped = filters.sort === "grupos";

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

  const q = filters.q.trim().length > 1 ? filters.q.trim() : "";
  const outside = q ? `/descobrir?q=${encodeURIComponent(q)}` : "/descobrir";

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
      <Link href={outside} className="to-discover">
        <i>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M15.5 8.5l-2 5-5 2 2-5z" />
          </svg>
        </i>
        <span>
          <b>Descobrir livros</b>
          <small>{q ? `Procurar “${q}” fora da estante` : "Ache um que ninguém daqui tem"}</small>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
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
          {genres.map(({ name, count }) => (
            <button
              key={name}
              aria-pressed={filters.genre === name}
              onClick={() => change({ genre: filters.genre === name ? "" : name })}
            >
              <span>
                {name}
                <small>{count}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      {themes.length > 0 && (
        <div className="chips tint" role="group" aria-label="Tema">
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
      <div className="chips" role="group" aria-label="Como ver os livros">
        {VIEWS.map((v) => (
          <button key={v.sort} type="button" aria-pressed={filters.sort === v.sort} onClick={() => change({ sort: v.sort })}>
            {v.label}
          </button>
        ))}
      </div>
      <p className="hint" role="status">
        {works.length} {works.length === 1 ? "livro" : "livros"}
        {shown.length > works.length && `, ${shown.length} exemplares`}
      </p>
      {shown.length === 0 ? (
        <div className="empty">
          <p>Nenhum livro com esses filtros.</p>
          <button className="button quiet small" onClick={() => change({ ...NO_FILTERS, sort: filters.sort })}>
            Limpar filtros
          </button>
        </div>
      ) : !split ? (
        <Books works={works} grouped={grouped} />
      ) : (
        groupHouses(shown, houses).map((h) => (
          <details key={h.id} className="house-shelf" open={!closed.includes(h.id)}>
            <summary
              onClick={(e) => {
                e.preventDefault();
                setClosed(closed.includes(h.id) ? closed.filter((id) => id !== h.id) : [...closed, h.id]);
              }}
            >
              <h2>{h.name}</h2>
              <small>
                {h.works.length} {h.works.length === 1 ? "livro" : "livros"}
              </small>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <Books works={h.works} grouped={grouped} />
          </details>
        ))
      )}
    </>
  );
}
