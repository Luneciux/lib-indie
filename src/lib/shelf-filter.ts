import { groupWorks, titleKey } from "./title";

export type ShelfItem = {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  /** A conta de quem é o livro, ou a casa quando os livros dela são de todos. */
  ownerId: string;
  isMine: boolean;
  houseId: string | null;
  addedAt: number;
  withWhom: string | null;
  /** Está com alguém de fora da família. */
  outside: boolean;
  genre: string;
  themes: string[];
  /** casa: o responsável escondeu da família, só a casa vê. */
  privacy: "aberto" | "bloqueado" | "escondido" | "casa";
  late: boolean;
  lists: string[];
  /** Média das avaliações da família, de 0 a 100. */
  score: number | null;
  /** O box, a coleção ou a série em que está. */
  set: { id: string; name: string; kind: "box" | "colecao" | "serie"; position: number } | null;
};

/** Uma obra na estante, com todos os exemplares dela. */
export type ShelfWork = ShelfItem & { copies: number };

/** Um cartão por obra. Mostra o exemplar que está em casa, se houver. */
export const groupCopies = (items: ShelfItem[]): ShelfWork[] =>
  groupWorks(items).map((copies) => ({ ...(copies.find((c) => !c.withWhom) ?? copies[0]!), set: copies.find((c) => c.set)?.set ?? null, copies: copies.length }));

/** As obras de cada casa, na ordem das casas. Obra que existe em duas casas aparece nas duas. Casa sem livro não entra. */
export function groupHouses(items: ShelfItem[], houses: { id: string; name: string }[]) {
  const known = new Set(houses.map((h) => h.id));
  return [
    ...houses.map((h) => ({ ...h, books: items.filter((i) => i.houseId === h.id) })),
    { id: "", name: "Outros livros", books: items.filter((i) => !i.houseId || !known.has(i.houseId)) },
  ].flatMap(({ books, ...h }) => (books.length ? [{ ...h, works: groupCopies(books) }] : []));
}

export const SORTS = { grupos: "Autor, série e box", titulo: "Título", autor: "Autor", recentes: "Adicionados por último", nota: "Nota da família" } as const;
export const STATUSES = { todos: "Todos", casa: "Em casa", fora: "Emprestados", atrasados: "Atrasados" } as const;

export type Filters = {
  q: string;
  status: keyof typeof STATUSES;
  sort: keyof typeof SORTS;
  author: string;
  genre: string;
  theme: string;
  owner: string;
  house: string;
  list: string;
};

export const NO_FILTERS: Filters = { q: "", status: "todos", sort: "grupos", author: "", genre: "", theme: "", owner: "", house: "", list: "" };

export function readFilters(params: URLSearchParams): Filters {
  const pick = <T extends object>(options: T, value: string | null, fallback: keyof T) =>
    value !== null && Object.hasOwn(options, value) ? (value as keyof T) : fallback;
  return {
    q: params.get("q") ?? "",
    status: pick(STATUSES, params.get("status"), "todos"),
    sort: pick(SORTS, params.get("sort"), "grupos"),
    author: params.get("author") ?? "",
    genre: params.get("genre") ?? "",
    theme: params.get("theme") ?? "",
    owner: params.get("owner") ?? "",
    house: params.get("house") ?? "",
    list: params.get("list") ?? "",
  };
}

/** Quantos livros cada casa mostra no começo, e quantos entram a cada "Ver mais". */
export const FIRST = 12;
export const MORE = 24;
export type Opened = Record<string, number>;

/** As casas em que a pessoa já pediu mais livros, no endereço: id.quantos, separados por vírgula. */
export const readOpened = (params: URLSearchParams): Opened =>
  Object.fromEntries(
    (params.get("mais") ?? "").split(",").flatMap((part) => {
      const [id, many] = part.split(".");
      return Number(many) > FIRST ? [[id ?? "", Math.floor(Number(many))]] : [];
    }),
  );
export const writeOpened = (opened: Opened) => Object.entries(opened).map(([id, many]) => `${id}.${many}`).join(",");

/** Só o que foge do padrão vai para o endereço da página. */
export function writeFilters(filters: Filters): string {
  const entries = Object.entries(filters).filter(([key, value]) => value !== NO_FILTERS[key as keyof Filters]);
  return new URLSearchParams(entries).toString();
}

const matchesStatus = (item: ShelfItem, status: Filters["status"]) =>
  status === "todos" ||
  (status === "casa" && !item.withWhom) ||
  (status === "fora" && item.withWhom !== null) ||
  (status === "atrasados" && item.late);

const byText = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" }).compare;

/** Os livros filtrados e quantos há em cada situação, dentro dos outros filtros. */
export function applyFilters(items: ShelfItem[], filters: Filters) {
  const words = filters.q.split(/\s+/).map(titleKey).filter(Boolean);
  const base = items.filter((item) => {
    const text = titleKey(`${item.title}${item.author}${item.withWhom ?? ""}`);
    return (
      words.every((w) => text.includes(w)) &&
      (!filters.author || item.author === filters.author) &&
      (!filters.genre || item.genre === filters.genre) &&
      (!filters.theme || item.themes.includes(filters.theme)) &&
      (!filters.house || item.houseId === filters.house) &&
      (!filters.owner || item.ownerId === filters.owner) &&
      (!filters.list || item.lists.includes(filters.list))
    );
  });
  const counts = Object.fromEntries(
    Object.keys(STATUSES).map((s) => [s, base.filter((i) => matchesStatus(i, s as Filters["status"])).length]),
  ) as Record<Filters["status"], number>;
  const shown = base
    .filter((i) => matchesStatus(i, filters.status))
    .sort((a, b) => {
      if (filters.sort === "recentes") return b.addedAt - a.addedAt || byText(a.title, b.title);
      if (filters.sort === "nota") return (b.score ?? -1) - (a.score ?? -1) || byText(a.title, b.title);
      // Sem autor vai para o fim.
      if (filters.sort === "autor")
        return Number(!a.author) - Number(!b.author) || byText(a.author, b.author) || byText(a.title, b.title);
      return byText(a.title, b.title);
    });
  return { shown, counts };
}

/** Valores que aparecem nos livros, do mais comum ao menos comum. */
export function tally(values: string[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || byText(a.name, b.name));
}
