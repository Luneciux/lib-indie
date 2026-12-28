export type Branch = { key: string; leaves: { key: string }[] };
type Placed<B extends Branch> = Omit<B, "leaves"> & { spot: Spot; leaves: (B["leaves"][number] & { spot: Spot })[] };
export type Spot = { x: number; y: number };

/** Espaço de cada pessoa na volta de fora, para os nomes não se encostarem. */
const SLOT = 68;
const MIN_SIZE = 350;

/**
 * Distribui a árvore em círculo: a família no centro, as casas em volta e as pessoas na ponta.
 * Cada casa ganha uma fatia proporcional a quantas pessoas moram nela.
 */
export function layoutTree<B extends Branch>(branches: B[]) {
  const weights = branches.map((b) => Math.max(1, b.leaves.length));
  const total = Math.max(3, weights.reduce((a, b) => a + b, 0));
  const size = Math.max(MIN_SIZE, Math.ceil((total * SLOT) / (2 * Math.PI) / 0.41));
  const center = size / 2;
  const at = (angle: number, radius: number): Spot => ({
    x: center + Math.cos(angle) * radius,
    y: center + Math.sin(angle) * radius,
  });
  let slot = 0;
  const placed = branches.map((branch, i): Placed<B> => {
    const start = slot;
    slot += weights[i]!;
    const angle = (position: number) => (position / total) * 2 * Math.PI - Math.PI / 2;
    return {
      ...branch,
      spot: at(angle(start + (weights[i]! - 1) / 2), size * 0.25),
      leaves: branch.leaves.map((leaf, j) => ({ ...leaf, spot: at(angle(start + j), size * 0.41) })),
    };
  });
  return { size, center: { x: center, y: center }, branches: placed };
}
