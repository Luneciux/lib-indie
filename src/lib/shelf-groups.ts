import type { ShelfWork } from "./shelf-filter";
import { titleKey } from "./title";

export type ShelfGroup = { key: string; name: string; kind: "box" | "colecao" | "serie" | "autor" | "resto"; works: ShelfWork[] };

const SMALL = new Set(["de", "da", "do", "das", "dos", "e", "del", "von", "van"]);

/** O nome do primeiro autor, em palavras: "Assis, Machado de" e "Machado de Assis" dão o mesmo. */
function nameOf(author: string): string[] {
  const first = author.split(/\s+(?:e|and)\s+|[;&/]/i)[0]!;
  const [before = "", after = ""] = first.split(",").map((s) => s.trim());
  const full = after && !/\s/.test(before) ? `${after} ${before}` : before;
  const words = full.split(/[\s.]+/).map(titleKey).filter((w) => w && !SMALL.has(w));
  return /^(varios|diversos|autores)/.test(words[0] ?? "") ? [] : words;
}

/** A mesma pessoa, mesmo com inicial no lugar do nome. Mais rígido que sameAuthor: um sobrenome ou um José em comum não basta. */
export function sameWriter(a: string, b: string) {
  const [x, y] = [nameOf(a), nameOf(b)];
  if (!x.length || !y.length) return false;
  const [few, many] = x.length <= y.length ? [x, y] : [y, x];
  if (few.length === 1) return many.length === 1 && few[0] === many[0];
  if (few.every((w) => many.includes(w))) return true;
  const initial = (p: string, q: string) => p === q || ((p.length === 1 || q.length === 1) && p[0] === q[0]);
  return few.at(-1) === many.at(-1) && initial(few[0]!, many[0]!);
}

const byText = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" }).compare;

/**
 * Junta box, coleções e séries, na ordem deles, e depois os livros soltos do mesmo autor.
 * Um conjunto de um autor só fica ao lado dos outros livros dele. O que não tem par vai para o fim.
 */
export function groupKin(works: ShelfWork[]): ShelfGroup[] {
  const sets = new Map<string, ShelfWork[]>();
  for (const w of works) if (w.set) sets.set(w.set.id, [...(sets.get(w.set.id) ?? []), w]);
  const authors: ShelfWork[][] = [];
  for (const w of works) {
    const known = authors.find((g) => sameWriter(g[0]!.author, w.author));
    if (known) known.push(w);
    else authors.push([w]);
  }
  const placed = new Set<string>();
  const groups: (ShelfGroup & { order: string })[] = [];
  for (const [id, books] of sets) {
    if (books.length < 2) continue;
    const { name, kind } = books[0]!.set!;
    const one = books.every((b) => sameWriter(books[0]!.author, b.author));
    groups.push({ key: id, name, kind, order: one ? writer(authors.find((g) => g.includes(books[0]!))!) : name, works: [...books].sort((a, b) => a.set!.position - b.set!.position) });
    for (const b of books) placed.add(b.id);
  }
  for (const all of authors) {
    const loose = all.filter((w) => !placed.has(w.id));
    if (all.length < 2 || !loose.length) continue;
    const name = writer(all);
    groups.push({ key: `autor ${name}`, name, kind: "autor", order: name, works: loose });
    for (const w of loose) placed.add(w.id);
  }
  groups.sort((a, b) => byText(a.order, b.order) || Number(a.kind === "autor") - Number(b.kind === "autor") || byText(a.name, b.name));
  const rest = works.filter((w) => !placed.has(w.id));
  return [...groups.map(({ order: _, ...g }) => g), ...(rest.length ? [{ key: "resto", name: "Demais livros", kind: "resto" as const, works: rest }] : [])];
}

/** O jeito mais comum de escrever o nome entre os livros da pessoa. No empate, o que não está invertido. */
function writer(works: ShelfWork[]) {
  const times = (name: string) => works.filter((w) => w.author === name).length - Number(name.includes(",")) / 2;
  return works.map((w) => w.author).reduce((best, name) => (times(name) > times(best) ? name : best));
}

/** Os primeiros grupos até chegar ao limite. Um box, uma série ou um autor não é cortado no meio; o resto é. */
export function firstOf(groups: ShelfGroup[], limit: number) {
  let left = limit;
  return groups.flatMap((g) => {
    if (left <= 0) return [];
    const works = g.kind === "resto" ? g.works.slice(0, left) : g.works;
    left -= works.length;
    return [{ ...g, works, total: g.works.length }];
  });
}
export const countBooks = (groups: { works: ShelfWork[] }[]) => groups.reduce((sum, g) => sum + g.works.length, 0);
