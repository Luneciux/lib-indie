import { findNear, type OwnedBook } from "./owned";

/** O outro livro com que um da importação se parece. */
export type Near = {
  title: string;
  author: string;
  coverUrl?: string | null;
  /** De onde ele é: já está em casa, ou veio antes na mesma importação. */
  from: { bookId: string; mine: boolean; owner: string } | { index: number };
};

/** fica: vale o outro. troca: vale o que está chegando. ambos: são dois livros. */
export type Choice = "fica" | "troca" | "ambos";

type Work = { title: string; author: string };

/** Procura um parecido em casa e, se não houver, entre os que vieram antes na importação. */
export function nearOf(book: Work, owned: OwnedBook[], earlier: (Work & { coverUrl?: string | null })[]): Near | undefined {
  const home = findNear(book, owned);
  if (home) {
    const { id, title, author, coverUrl, isMine, owner } = home;
    return { title, author, coverUrl, from: { bookId: id, mine: isMine, owner } };
  }
  const listed = earlier.map((b, i) => ({ id: String(i), title: b.title, author: b.author, owner: "", isMine: true }));
  const twin = findNear(book, listed);
  return twin && { ...earlier[Number(twin.id)]!, title: twin.title, author: twin.author, from: { index: Number(twin.id) } };
}

/** O que dá para escolher. O livro de outra pessoa da casa só ela pode mudar. */
export function choicesFor({ from }: Near): { value: Choice; label: string }[] {
  const inList = "index" in from;
  return [
    { value: "fica", label: inList ? "Ficar com o primeiro" : from.mine ? "Manter o da estante" : `Manter o de ${from.owner}` },
    ...(inList || from.mine ? [{ value: "troca" as const, label: inList ? "Ficar com o segundo" : "Trocar pelo novo" }] : []),
    { value: "ambos", label: "São livros diferentes" },
  ];
}

type Row = Work & { keep: boolean; near?: Near; choice?: Choice; /** Correção no livro que já está na estante. */ fix?: Work };

/** O que cada escolha faz: quais entram na estante e quais livros de casa mudam de nome. */
export function resolveNear<T extends Row>(items: T[]) {
  // O segundo ficou no lugar do primeiro.
  const replaced = new Set(items.flatMap((i) => (i.keep && i.choice === "troca" && i.near && "index" in i.near.from ? [i.near.from.index] : [])));
  const enters = (item: T, index: number) => {
    if (!item.keep || replaced.has(index)) return false;
    if (!item.near) return true;
    return item.choice === "ambos" || (item.choice === "troca" && "index" in item.near.from);
  };
  const fixes = items.flatMap(({ near, choice, keep, fix, title, author }) => {
    if (!keep || !near || "index" in near.from || !near.from.mine) return [];
    const wanted = choice === "troca" ? { title, author } : choice === "fica" ? fix : undefined;
    if (!wanted?.title.trim() || (wanted.title === near.title && wanted.author === near.author)) return [];
    return [{ bookId: near.from.bookId, title: wanted.title, author: wanted.author }];
  });
  return { enters: items.map(enters), fixes, open: items.filter((i) => i.keep && i.near && !i.choice).length };
}
