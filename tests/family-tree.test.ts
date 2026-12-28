import { expect, test } from "vitest";
import { layoutTree } from "@/lib/family-tree";

test("pessoas não se encostam e ficam dentro da área, com poucas ou muitas", () => {
  for (const sizes of [[1], [1, 0, 0], [3, 2, 1, 4], [12, 9, 15]]) {
    const { size, branches } = layoutTree(
      sizes.map((n, i) => ({ key: `c${i}`, leaves: Array.from({ length: n }, (_, j) => ({ key: `p${i}-${j}` })) })),
    );
    const spots = branches.flatMap((b) => b.leaves.map((l) => l.spot));
    for (const [i, a] of spots.entries()) {
      expect(Math.min(a.x, a.y, size - a.x, size - a.y)).toBeGreaterThan(30);
      for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(55);
    }
  }
});
