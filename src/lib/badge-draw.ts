import { BADGE_TONES, DARK, EDGE, paintOf, Pen, WIDTH } from "./retro-draw";

// A imagem de uma badge para o Instagram, feita no aparelho. A foto não sai dele.

export type Shape = "story" | "post";
export const SHAPES: { value: Shape; label: string; height: number; /** Onde o texto termina. No story, embaixo fica a caixa de resposta. */ bottom: number }[] = [
  { value: "story", label: "Story", height: 1920, bottom: 1620 },
  { value: "post", label: "Post", height: 1350, bottom: 1270 },
];

export type Shared = { name: string; about: string; icon: string; tone: string; level: number; /** "5 vezes" */ amount: string };
/** x e y vão de 0 a 1: que parte da foto aparece quando ela é maior que a imagem. */
export type Place = { x: number; y: number; zoom: number };
export type BadgeScene = { badge: Shared; shape: Shape; photo: HTMLCanvasElement | null; place: Place; caption: string; font: string };

/** O tamanho da foto na imagem, cobrindo tudo. */
export function photoSize(photo: { width: number; height: number }, height: number, zoom: number) {
  const scale = Math.max(WIDTH / photo.width, height / photo.height) * zoom;
  return { w: photo.width * scale, h: photo.height * scale };
}

export function drawBadge(canvas: HTMLCanvasElement, { badge, shape, photo, place, caption, font }: BadgeScene) {
  const { height, bottom } = SHAPES.find((s) => s.value === shape)!;
  Object.assign(canvas, { width: WIDTH, height });
  const ctx = canvas.getContext("2d")!;
  const tone = BADGE_TONES[badge.tone] ?? BADGE_TONES.main!;
  const ink = photo ? "#fff" : DARK;
  const pen = new Pen(ctx, { ...paintOf("noite", 0), ink }, font, new Map(), Infinity);

  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, WIDTH, height);
  if (photo) {
    const { w, h } = photoSize(photo, height, place.zoom);
    ctx.drawImage(photo, (WIDTH - w) * place.x, (height - h) * place.y, w, h);
    const shade = ctx.createLinearGradient(0, height * 0.35, 0, height);
    shade.addColorStop(0, "#00000000");
    shade.addColorStop(0.55, "#000000b8");
    shade.addColorStop(1, "#000000e6");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, WIDTH, height);
  }

  const medal = (cx: number, cy: number, r: number, back: string, front: string) => pen.medal(badge, cx, cy, r, back, front);

  // De baixo para cima: primeiro mede, depois escreve.
  const lines = [
    { text: badge.name, size: 112, weight: 800, lines: 3, gap: 18, leading: 1.02 },
    { text: badge.about, size: 46, weight: 500, lines: 3, gap: 22, leading: 1.25 },
    ...(caption.trim() ? [{ text: `“${caption.trim()}”`, size: 46, weight: 650, lines: 4, gap: 30, leading: 1.25 }] : []),
  ].map((l) => {
    pen.style(l.size, l.weight);
    return { ...l, tall: pen.wrap(l.text, WIDTH - EDGE * 2, l.lines).length * l.size * l.leading + l.gap };
  });
  const foot = bottom - 44;
  let y = foot - 40 - lines.reduce((n, l) => n + l.tall, 0);
  if (photo) medal(EDGE + 105, y - 135, 105, tone, DARK);
  else medal(WIDTH / 2, (shape === "story" ? 200 : 60) + (y - (shape === "story" ? 200 : 60)) / 2, Math.min(300, (y - (shape === "story" ? 260 : 120)) / 2), DARK, tone);
  for (const l of lines) {
    pen.text(l.text, EDGE, y, { size: l.size, weight: l.weight, lines: l.lines, leading: l.leading });
    y += l.tall;
  }
  pen.text(`Badge nível ${badge.level}, ${badge.amount}`, EDGE, foot, { size: 36, weight: 550, width: 640 });
  pen.text("estante", WIDTH - EDGE, foot, { size: 38, weight: 750, align: "right", width: 300 });
}

export async function badgeFile(scene: BadgeScene, name: string) {
  const canvas = document.createElement("canvas");
  drawBadge(canvas, scene);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.93));
  if (!blob) throw new Error("O navegador não gerou a imagem.");
  return new File([blob], name, { type: "image/jpeg" });
}
