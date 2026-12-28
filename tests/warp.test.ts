import { expect, test } from "vitest";
import { flatSize, flatten, fromFlat, isFrame, type Quad } from "@/lib/warp";

const quad: Quad = [{ x: 0.2, y: 0.1 }, { x: 0.8, y: 0.2 }, { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.8 }];

test("os cantos da capa caem nos cantos escolhidos", () => {
  const at = fromFlat(quad);
  for (const [i, [u, v]] of ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).entries()) {
    expect(at(u, v).x).toBeCloseTo(quad[i]!.x);
    expect(at(u, v).y).toBeCloseTo(quad[i]!.y);
  }
  // Retângulo comum é só um recorte.
  expect(fromFlat([{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 1 }])(0.5, 0.5)).toEqual({ x: 0.25, y: 0.5 });
});

test("cantos cruzados ou juntos demais não valem", () => {
  expect(isFrame(quad)).toBe(true);
  expect(isFrame([quad[1], quad[0], quad[2], quad[3]])).toBe(false);
  expect(isFrame([quad[0], quad[0], quad[2], quad[3]])).toBe(false);
});

test("recorta com o tamanho certo e a cor certa", () => {
  const half: Quad = [{ x: 0.5, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0.5, y: 1 }];
  expect(flatSize(half, 2000, 1500)).toEqual({ width: 600, height: 900 });
  // Metade esquerda preta, metade direita branca: sobra só a branca.
  const data = Array.from({ length: 8 * 4 }, (_, i) => [...Array(3).fill(i % 8 < 4 ? 0 : 255), 255]).flat();
  const to = { data: new Uint8ClampedArray(3 * 4 * 4), width: 3, height: 4 };
  flatten({ data, width: 8, height: 4 }, half, to);
  expect([...to.data].filter((_, i) => i % 12 > 3).every((c) => c === 255)).toBe(true);
});
