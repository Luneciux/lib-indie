export type Point = { x: number; y: number };
/** Os cantos do livro na foto, de 0 a 1: de cima à esquerda, no sentido do relógio. */
export type Quad = [Point, Point, Point, Point];

/** Os quatro cantos formam um quadro sem dobrar nem cruzar, com um tamanho que ainda dá para ver. */
export function isFrame(q: Quad) {
  return q.every((p, i) => {
    const [a, b] = [q[(i + 1) % 4]!, q[(i + 2) % 4]!];
    return (a.x - p.x) * (b.y - a.y) - (a.y - p.y) * (b.x - a.x) > 0.004;
  });
}

/** De um ponto da capa reta (0 a 1) para o ponto da foto, com a perspectiva desfeita. */
export function fromFlat([a, b, c, d]: Quad) {
  const [dx1, dx2, dx3] = [b.x - c.x, d.x - c.x, a.x - b.x + c.x - d.x];
  const [dy1, dy2, dy3] = [b.y - c.y, d.y - c.y, a.y - b.y + c.y - d.y];
  const base = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / base;
  const h = (dx1 * dy3 - dx3 * dy1) / base;
  return (u: number, v: number): Point => {
    const w = g * u + h * v + 1;
    return {
      x: ((b.x - a.x + g * b.x) * u + (d.x - a.x + h * d.x) * v + a.x) / w,
      y: ((b.y - a.y + g * b.y) * u + (d.y - a.y + h * d.y) * v + a.y) / w,
    };
  };
}

/** Tamanho da capa pronta, com as medidas que os cantos têm na foto. */
export function flatSize(q: Quad, width: number, height: number, most = 900) {
  const side = (i: number, j: number) => Math.hypot((q[i]!.x - q[j]!.x) * width, (q[i]!.y - q[j]!.y) * height);
  const [w, h] = [(side(0, 1) + side(3, 2)) / 2, (side(0, 3) + side(1, 2)) / 2];
  const scale = Math.min(1, most / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** Recorta e endireita: cada ponto da capa pronta busca a cor dele na foto. */
export function flatten(from: { data: ArrayLike<number>; width: number; height: number }, quad: Quad, to: { data: Uint8ClampedArray; width: number; height: number }) {
  const at = fromFlat(quad);
  for (let y = 0; y < to.height; y++)
    for (let x = 0; x < to.width; x++) {
      const p = at((x + 0.5) / to.width, (y + 0.5) / to.height);
      const px = Math.min(from.width - 1, Math.max(0, p.x * from.width - 0.5));
      const py = Math.min(from.height - 1, Math.max(0, p.y * from.height - 0.5));
      const [x0, y0] = [Math.floor(px), Math.floor(py)];
      const [x1, y1] = [Math.min(from.width - 1, x0 + 1), Math.min(from.height - 1, y0 + 1)];
      const [fx, fy] = [px - x0, py - y0];
      const [i, j, k, l] = [(y0 * from.width + x0) * 4, (y0 * from.width + x1) * 4, (y1 * from.width + x0) * 4, (y1 * from.width + x1) * 4];
      const o = (y * to.width + x) * 4;
      for (let c = 0; c < 3; c++)
        to.data[o + c] =
          (from.data[i + c]! * (1 - fx) + from.data[j + c]! * fx) * (1 - fy) + (from.data[k + c]! * (1 - fx) + from.data[l + c]! * fx) * fy;
      to.data[o + 3] = 255;
    }
}
