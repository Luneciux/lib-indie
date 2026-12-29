"use client";

import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  applyFilters,
  FIRST,
  groupCopies,
  groupHouses,
  MORE,
  NO_FILTERS,
  readFilters,
  readOpened,
  SORTS,
  STATUSES,
  tally,
  writeFilters,
  writeOpened,
  type Filters,
  type Opened,
  type ShelfItem,
  type ShelfWork,
} from "@/lib/shelf-filter";
import { countBooks, firstOf, groupKin, type ShelfGroup } from "@/lib/shelf-groups";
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

/** Os livros de uma casa, em grupos ou um atrás do outro, até o limite. */
function Books({ works, grouped, limit, more }: { works: ShelfWork[]; grouped: boolean; limit: number; more?: (left: number) => ReactNode }) {
  const kin: ShelfGroup[] = grouped ? groupKin(works) : [{ key: "resto", name: "", kind: "resto", works }];
  const groups = firstOf(kin, limit);
  const next = countBooks(firstOf(kin, limit + MORE)) - countBooks(groups);
  return (
    <>
      {kin.length === 1 && kin[0]!.kind === "resto" ? (
        <Tiles works={groups[0]!.works} />
      ) : (
        <div className="kins">
          {groups.map((g) => (
            <section key={g.key} className={g.works.length > 3 || g.kind === "resto" ? "kin wide" : g.works.length === 3 ? "kin three" : "kin"}>
              <h3>
                {g.name}{" "}
                <small>{[KINDS[g.kind], `${g.total} ${g.total === 1 ? "livro" : "livros"}`].filter(Boolean).join(", ")}</small>
              </h3>
              <Tiles works={g.works} />
            </section>
          ))}
        </div>
      )}
      {countBooks(groups) < works.length && more?.(next)}
    </>
  );
}

export function Shelf({ items, owners, houses, lists }: Props) {
  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => readFilters(new URLSearchParams(params)));
  const [opened, setOpened] = useState<Opened>(() => readOpened(new URLSearchParams(params)));
  const { shown, counts } = applyFilters(items, filters);
  const works = groupCopies(shown);
  // Com livros de uma casa só, o nome dela não ajuda em nada.
  const split = groupHouses(items, houses).length > 1;
  const extras =
    [filters.author, filters.owner, filters.house, filters.list].filter(Boolean).length + Number(filters.status !== "todos");
  const [open, setOpen] = useKept("filtros", extras > 0);
  const [closed, setClosed] = useKept<string[]>("fechadas", []);
  const grouped = filters.sort === "grupos";

  const remember = (filters: Filters, opened: Opened) => {
    const query = [writeFilters(filters), Object.keys(opened).length > 0 && `mais=${writeOpened(opened)}`].filter(Boolean).join("&");
    window.history.replaceState(null, "", query ? `/buscar?${query}` : "/buscar");
  };
  // Os filtros ficam no endereço, para voltar de um livro e achar tudo como estava.
  const change = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    remember(next, opened);
  };
  const more = (house: string) => {
    const next = { ...opened, [house]: (opened[house] ?? FIRST) + MORE };
    setOpened(next);
    remember(filters, next);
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
        <Books works={works} grouped={grouped} limit={Infinity} />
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
            <Books
              works={h.works}
              grouped={grouped}
              limit={opened[h.id] ?? FIRST}
              more={(next) => (
                <button type="button" className="button quiet small more" aria-label={`Ver mais ${next} livros de ${h.name}`} onClick={() => more(h.id)}>
                  Ver mais {next}
                </button>
              )}
            />
          </details>
        ))
      )}
    </>
  );
}
