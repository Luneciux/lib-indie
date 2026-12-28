/** Chave para reconhecer o mesmo livro mesmo com acento ou pontuação diferente. */
export const titleKey = (title: string) =>
  title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

type Work = { title: string; author: string };

const words = (name: string) => new Set(name.split(/[\s,.]+/).map(titleKey).filter((w) => w.length > 2));

/** Sem autor em um dos dois, o título decide. */
export function sameAuthor(a: string, b: string) {
  const [mine, theirs] = [words(a), words(b)];
  return mine.size === 0 || theirs.size === 0 || [...mine].some((w) => theirs.has(w));
}

/** Exemplares da mesma obra: título igual e autor compatível. */
export const sameWork = (a: Work, b: Work) => titleKey(a.title) === titleKey(b.title) && sameAuthor(a.author, b.author);

/** Junta os exemplares da mesma obra, na ordem em que aparecem. */
export function groupWorks<T extends Work>(items: T[]): T[][] {
  const byTitle = new Map<string, T[][]>();
  const groups: T[][] = [];
  for (const item of items) {
    const key = titleKey(item.title);
    const same = byTitle.get(key) ?? [];
    byTitle.set(key, same);
    const group = same.find((g) => g.every((x) => sameAuthor(x.author, item.author)));
    if (group) group.push(item);
    else {
      const created = [item];
      same.push(created);
      groups.push(created);
    }
  }
  return groups;
}
