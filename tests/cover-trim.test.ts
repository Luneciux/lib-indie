import { expect, test } from "vitest";
import { findBook, fitBook, WHOLE } from "@/lib/cover-trim";

type Rect = [x: number, y: number, w: number, h: number, colour: number];
const draw = (width: number, height: number, rects: Rect[], back = 255) => {
  const pixels = new Uint8ClampedArray(width * height * 4).fill(back);
  for (const [x, y, w, h, colour] of rects)
    for (let j = y; j < y + h; j++) pixels.fill(colour, (j * width + x) * 4, (j * width + x + w) * 4);
  return findBook(pixels, width, height);
};

test("corta a margem lisa em volta do livro", () => {
  const box = draw(100, 100, [[30, 10, 40, 60, 90]])!;
  expect(box).toEqual({ x: 0.31, y: 0.11, w: 0.38, h: 0.58 });
  // Só dos lados, ou fundo preto.
  expect(draw(100, 120, [[15, 0, 70, 120, 90]])).toMatchObject({ x: 0.16, y: 0, h: 1 });
  expect(draw(100, 100, [[30, 10, 40, 60, 200]], 0)).not.toBeNull();
});

test("não mexe em capa branca, moldura da capa, capa cheia nem foto comum", () => {
  expect(draw(80, 120, [[20, 30, 40, 6, 0], [25, 50, 30, 40, 0]])).toBeNull();
  expect(draw(100, 100, [[30, 20, 10, 60, 0], [45, 30, 25, 4, 0]])).toBeNull();
  expect(draw(80, 120, [[8, 8, 64, 104, 90]])).toBeNull();
  expect(draw(80, 120, [[0, 0, 80, 120, 90]])).toBeNull();
  expect(draw(100, 100, [])).toBeNull();
  expect(draw(100, 100, [[30, 10, 40, 60, 90]], 150)).toBeNull();
});

test("o livro cobre a área toda e fica no centro", () => {
  // Livro de 40 por 60 no meio de um quadrado de 100.
  expect(fitBook({ x: 0.3, y: 0.2, w: 0.4, h: 0.6 }, 100, 100).image).toEqual({ width: "250%", height: "166.67%", left: "-75%", top: "-33.33%" });
});

test("capa um pouco mais larga entra inteira, sem cortar as laterais", () => {
  const whole = { width: "100%", height: "100%", left: "0%", top: "0%" };
  expect(fitBook(WHOLE, 300, 400)).toEqual({ ratio: 2 / 3, image: whole });
  expect(fitBook(WHOLE, 300, 400, true)).toEqual({ ratio: 0.75, image: whole });
  // Quadrada: na prateleira ainda corta um pouco; na página do livro, não.
  expect(parseFloat(fitBook(WHOLE, 400, 400).image.width)).toBeCloseTo(130.43);
  expect(fitBook(WHOLE, 400, 400, true)).toEqual({ ratio: 0.9, image: whole });
});
