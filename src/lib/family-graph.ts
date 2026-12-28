type GraphFamily = { id: string; houses: { id: string }[] };

export const COLUMN = 104;
const PILL = 168;

/**
 * Onde fica cada família e cada casa no grafo de todas as famílias, contando o centro de cada uma.
 * A casa fica perto das famílias dela, então as que ligam duas famílias caem no meio.
 * `loose` são as famílias com gente sem casa: elas ganham uma coluna, com o id da família.
 */
export function layoutFamilies(families: GraphFamily[], loose: string[] = []) {
  const columns = new Map<string, { id: string; loose: boolean; families: number[] }>();
  families.forEach((f, i) => {
    for (const h of f.houses) {
      const column = columns.get(h.id) ?? { id: h.id, loose: false, families: [] };
      column.families.push(i);
      columns.set(h.id, column);
    }
    if (loose.includes(f.id)) columns.set(`loose:${f.id}`, { id: f.id, loose: true, families: [i] });
  });
  const mean = (all: number[]) => all.reduce((sum, n) => sum + n, 0) / all.length;
  const sorted = [...columns.values()].sort((a, b) => mean(a.families) - mean(b.families));
  const width = Math.max(sorted.length * COLUMN, families.length * PILL);
  const start = (width - sorted.length * COLUMN) / 2 + COLUMN / 2;
  const houses = sorted.map((c, i) => ({ ...c, x: start + i * COLUMN }));

  const xs = families.map((_, i) => {
    const own = houses.filter((h) => h.families.includes(i)).map((h) => h.x);
    return own.length ? mean(own) : width / 2;
  });
  // As famílias não podem ficar uma em cima da outra nem sair do desenho.
  xs.forEach((x, i) => (xs[i] = Math.max(x, i ? xs[i - 1] + PILL : PILL / 2)));
  for (let i = xs.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i], width - PILL / 2 - (xs.length - 1 - i) * PILL);

  return { width, houses, families: families.map((f, i) => ({ id: f.id, x: xs[i] })) };
}
