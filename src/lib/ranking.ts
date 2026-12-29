/** Do maior para o menor. Quem empata divide o lugar. */
export function rank<T, K extends keyof T>(people: T[], metric: K) {
  const points = (p: T) => Number(p[metric]);
  return [...people].sort((a, b) => points(b) - points(a)).map((p) => ({ ...p, points: points(p), place: 1 + people.filter((o) => points(o) > points(p)).length }));
}
