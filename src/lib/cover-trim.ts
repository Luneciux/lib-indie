/** Parte da imagem, em frações de 0 a 1. */
export type Box = { x: number; y: number; w: number; h: number };

/** A diferença de cor que ainda conta como a mesma margem: JPEG deixa sujeira perto das bordas. */
const NEAR = 26;
/** Quanto da borda do livro precisa ser diferente da margem. Texto solto em capa branca não chega a isso. */
const SOLID = 0.85;

/**
 * Acha o livro dentro de uma imagem com margem lisa branca ou preta, como foto de loja.
 * Capa branca com texto e capa com moldura própria ficam como estão: na dúvida, null.
 */
export function findBook(pixels: ArrayLike<number>, width: number, height: number): Box | null {
  const at = (x: number, y: number) => (y * width + x) * 4;
  const corners = [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)];
  const base = [0, 1, 2].map((c) => pixels[corners[0]! + c]!);
  if (!base.every((c) => c > 235) && !base.every((c) => c < 20)) return null;
  const plain = (i: number) => base.every((c, n) => Math.abs(pixels[i + n]! - c) <= NEAR);
  if (!corners.every(plain)) return null;

  /** Quanto da linha ou coluna não é margem. */
  const row = (y: number, from = 0, to = width) => share(from, to, (x) => at(x, y));
  const column = (x: number, from = 0, to = height) => share(from, to, (y) => at(x, y));
  const share = (from: number, to: number, index: (n: number) => number) => {
    let filled = 0;
    for (let n = from; n < to; n++) if (!plain(index(n))) filled++;
    return filled / (to - from);
  };
  const EMPTY = 0.02;
  let [top, bottom, left, right] = [0, height, 0, width];
  while (top < bottom && row(top) <= EMPTY) top++;
  while (bottom > top && row(bottom - 1) <= EMPTY) bottom--;
  while (left < right && column(left) <= EMPTY) left++;
  while (right > left && column(right - 1) <= EMPTY) right--;
  const sides = [left > 0, right < width, top > 0, bottom < height];
  if (!sides.some(Boolean)) return null;
  const [w, h] = [right - left, bottom - top];
  if (w < width * 0.3 || h < height * 0.3) return null;
  // O que sobra tem de ter jeito de livro.
  if (w / h < 0.5 || w / h > 0.9) return null;
  // Margem igual nos quatro lados, em imagem que já tem jeito de livro, costuma ser a moldura da capa.
  if (sides.every(Boolean) && width / height > 0.58 && width / height < 0.82) return null;
  // Um pouco para dentro, onde a borda do livro já não se mistura com a margem.
  const inset = 1;
  const solid =
    (!sides[0] || column(left + inset, top, bottom) >= SOLID) &&
    (!sides[1] || column(right - 1 - inset, top, bottom) >= SOLID) &&
    (!sides[2] || row(top + inset, left, right) >= SOLID) &&
    (!sides[3] || row(bottom - 1 - inset, left, right) >= SOLID);
  if (!solid) return null;
  const cut = (yes: boolean | undefined) => (yes ? inset : 0);
  const [x0, x1] = [left + cut(sides[0]), right - cut(sides[1])];
  const [y0, y1] = [top + cut(sides[2]), bottom - cut(sides[3])];
  return { x: x0 / width, y: y0 / height, w: (x1 - x0) / width, h: (y1 - y0) / height };
}

export const WHOLE: Box = { x: 0, y: 0, w: 1, h: 1 };
/** A proporção das capas nas prateleiras, para ficarem alinhadas. */
const SHELF = 2 / 3;
/** O quanto a imagem pode esticar para caber inteira. Até aqui quase não se nota, e não corta o título. */
const STRETCH = 1.15;
const within = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * O quadro da capa, e o tamanho e a posição da imagem em % dele, para o livro cobrir tudo e ficar no centro.
 * Com natural, o quadro toma a proporção do livro. Sem, é o das prateleiras: a imagem estica um pouco e só corta o que ainda passar.
 */
export function fitBook(box: Box, width: number, height: number, natural = false) {
  const shape = (box.w * width) / (box.h * height);
  const ratio = natural ? within(shape, 0.5, 0.9) : SHELF;
  const across = width / within(shape / ratio, 1 / STRETCH, STRETCH);
  const scale = Math.max(ratio / (box.w * across), 1 / (box.h * height));
  const [w, h] = [(across * scale) / ratio, height * scale];
  const percent = (n: number) => `${Math.round(n * 10000) / 100}%`;
  return { ratio, image: { width: percent(w), height: percent(h), left: percent(0.5 - (box.x + box.w / 2) * w), top: percent(0.5 - (box.y + box.h / 2) * h) } };
}
