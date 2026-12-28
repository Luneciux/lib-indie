/** Onde fica cada família no mapa e o espaço que ela ocupa, em pontos do mapa. */
export type Spot = {
  x: number;
  y: number;
  /** Raio do círculo de fundo. */
  halo: number;
  /** Metade da largura e da altura, com as pessoas. */
  w: number;
  h: number;
  /** Lugar de cada pessoa a partir do centro. */
  people: { x: number; y: number }[];
};
export type Camera = { x: number; y: number; k: number };
type Size = { width: number; height: number };

const TURN = Math.PI * 2;
/** Metade do espaço de uma pessoa com nome e capas. */
const PERSON = { w: 80, h: 88 };
const RING = 158;
const GAP = 90;
/** Metade da largura do nome da família vista de longe, em pontos da tela. */
const LABEL = 66;

function planet(count: number, alone: boolean, wide: boolean): Omit<Spot, "x" | "y"> {
  if (alone) return { halo: 105, w: 105, h: 105, people: [{ x: 0, y: 0 }] };
  const ring = Math.max(count === 4 ? 172 : RING, (count * PERSON.w * 2) / TURN);
  const start = count === 4 ? TURN / 8 : count === 2 && wide ? 0 : -TURN / 4;
  const people = Array.from({ length: count }, (_, i) => {
    const angle = start + (i * TURN) / count;
    return { x: Math.cos(angle) * ring, y: Math.sin(angle) * ring };
  });
  const most = (axis: "x" | "y") => Math.max(0, ...people.map((p) => Math.abs(p[axis])));
  const halo = ring + 70;
  return { halo, w: Math.max(most("x") + PERSON.w, 90), h: Math.max(most("y") + PERSON.h, 90), people };
}

/** A minha família no meio e as outras em volta, viradas do jeito que melhor cabe na tela. */
export function layoutMap(families: { people: number; alone: boolean }[], view: Size): Spot[] {
  const wide = view.width > view.height;
  const [center, ...around] = families.map((f) => planet(f.people, f.alone, wide));
  if (!center) return [];
  const middle = { ...center, x: 0, y: 0 };
  if (!around.length) return [middle];
  const biggest = Math.max(...around.map((p) => p.halo));
  // Vizinhas no círculo não se encostam: a corda entre duas precisa caber as duas.
  const apart = around.length > 1 ? (biggest + GAP / 2) / Math.sin(Math.PI / around.length) : 0;
  const far = Math.max(center.halo + biggest + GAP, apart);
  const place = (turn: number): Spot[] => [
    middle,
    ...around.map((p, i) => {
      const angle = turn + (i * TURN) / around.length;
      return { ...p, x: Math.cos(angle) * far, y: Math.sin(angle) * far };
    }),
  ];
  const options = Array.from({ length: 24 }, (_, i) => place(-TURN / 4 + (i * TURN) / around.length / 24));
  const best = options.reduce((a, b) => (frameAll(b, view).k > frameAll(a, view).k + 0.001 ? b : a));
  // Sobrou tela para um lado: espalha até lá, sem diminuir o desenho.
  const { k } = frameAll(best, view);
  const spread = (by: number) => best.map((s) => (wide ? { ...s, x: s.x * by } : { ...s, y: s.y * by }));
  return [1.8, 1.6, 1.4, 1.2].map(spread).find((spots) => frameAll(spots, view).k > k - 0.001) ?? best;
}

const frame = (left: number, top: number, right: number, bottom: number, view: Size, most: number): Camera => {
  // A barra de botões cobre a parte de baixo.
  const height = view.height - 60;
  const k = Math.min(view.width / (right - left), height / (bottom - top), most);
  return { k, x: view.width / 2 - ((left + right) / 2) * k, y: height / 2 - ((top + bottom) / 2) * k };
};

/** Câmera em que todas as famílias aparecem. */
export function frameAll(spots: Spot[], view: Size) {
  const fit = (label: number) => {
    const half = (s: Spot) => Math.max(s.halo, label);
    return frame(
      Math.min(...spots.map((s) => s.x - half(s))) - 20,
      Math.min(...spots.map((s) => s.y - s.halo)) - 20,
      Math.max(...spots.map((s) => s.x + half(s))) + 20,
      Math.max(...spots.map((s) => s.y + s.halo)) + 50,
      view,
      0.8,
    );
  };
  // O nome tem tamanho fixo na tela, então ocupa mais do mapa quanto mais longe.
  return fit(LABEL / fit(0).k);
}

/** Câmera em uma família só. */
export const frameOne = (s: Spot, view: Size) => frame(s.x - s.w - 6, s.y - s.h - 10, s.x + s.w + 6, s.y + s.h + 10, view, 1.2);

/** Muda o zoom sem tirar do lugar o ponto que está embaixo do dedo. */
export function zoomAt(c: Camera, at: { x: number; y: number }, factor: number, [least, most]: [number, number]): Camera {
  const k = Math.min(most, Math.max(least, c.k * factor));
  return { k, x: at.x - ((at.x - c.x) * k) / c.k, y: at.y - ((at.y - c.y) * k) / c.k };
}
