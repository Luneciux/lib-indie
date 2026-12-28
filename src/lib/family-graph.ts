type GraphFamily = { id: string; houses: { id: string }[] };
type Column = { id: string; loose: boolean; families: number[] };

/** Largura de uma pessoa e o mínimo de uma casa no desenho. */
export const PERSON = 88;
const HOUSE = 112;
const PILL = 176;

export const widthOf = (people: number) => Math.max(HOUSE, people * PERSON);

/**
 * Onde fica cada família e cada casa no grafo, contando o centro de cada uma.
 * A casa fica perto das famílias dela, então as que ligam duas famílias caem no meio.
 * `loose` são as famílias com gente sem casa: elas ganham uma coluna, com o id da família.
 * `people` diz quantas pessoas ficam embaixo de cada coluna, lado a lado.
 */
export function layoutFamilies(
  families: GraphFamily[],
  { loose = [], people = () => 1 }: { loose?: string[]; people?: (column: Column) => number } = {},
) {
  const columns = new Map<string, Column>();
  families.forEach((f, i) => {
    for (const h of f.houses) {
      const column = columns.get(h.id) ?? { id: h.id, loose: false, families: [] };
      column.families.push(i);
      columns.set(h.id, column);
    }
    if (loose.includes(f.id)) columns.set(`loose:${f.id}`, { id: f.id, loose: true, families: [i] });
  });
  const mean = (all: number[]) => all.reduce((sum, n) => sum + n, 0) / all.length;
  const sorted = [...columns.values()].sort((a, b) => mean(a.families) - mean(b.families)).map((c) => ({ ...c, width: widthOf(people(c)) }));
  const total = sorted.reduce((sum, c) => sum + c.width, 0);
  const width = Math.max(total, families.length * PILL);
  let left = (width - total) / 2;
  const houses = sorted.map((c) => {
    left += c.width;
    return { ...c, x: left - c.width / 2 };
  });

  const xs = families.map((_, i) => {
    const own = houses.filter((h) => h.families.includes(i)).map((h) => h.x);
    return own.length ? mean(own) : width / 2;
  });
  // As famílias não podem ficar uma em cima da outra nem sair do desenho.
  xs.forEach((x, i) => (xs[i] = Math.max(x, i ? xs[i - 1] + PILL : PILL / 2)));
  for (let i = xs.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i], width - PILL / 2 - (xs.length - 1 - i) * PILL);

  return { width, houses, families: families.map((f, i) => ({ id: f.id, x: xs[i] })) };
}
