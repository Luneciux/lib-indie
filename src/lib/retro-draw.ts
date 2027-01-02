import { findBook, WHOLE, type Box } from "./cover-trim";
import { coverSrc } from "./covers";
import { periodName, type Period, type RetroBook, type Summary } from "./retro";
import { formatScore } from "./review-score";

/** O tamanho dos stories do Instagram. */
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const EDGE = 90;
const INNER = WIDTH - EDGE * 2;
/** Em cima e embaixo o Instagram põe o nome da conta e a caixa de resposta. */
const TOP = 270;
const BOTTOM = 1580;

export type Look = "noite" | "claro" | "cor";
export const LOOKS: { value: Look; label: string }[] = [
  { value: "noite", label: "Escuro" },
  { value: "cor", label: "Colorido" },
  { value: "claro", label: "Claro" },
];
const TONES = ["#ffc629", "#5cc8ff", "#ff8a5c", "#8ddb7a", "#ff9ec4", "#c9a2ff"];
const DARK = "#17171a";

type Paint = { bg: string; ink: string; soft: string; wash: string; tone: (i: number) => string; onTone: string };
export function paintOf(look: Look, slide: number): Paint {
  if (look === "cor") return { bg: TONES[slide % TONES.length]!, ink: DARK, soft: "#17171abf", wash: "#17171a1f", tone: () => DARK, onTone: "#fff" };
  const tone = (i: number) => TONES[(slide + i) % TONES.length]!;
  if (look === "claro") return { bg: "#f6f6f7", ink: DARK, soft: "#64646b", wash: "#e4e4e8", tone, onTone: DARK };
  return { bg: "#0f0f11", ink: "#f5f5f6", soft: "#a5a5ad", wash: "#26262a", tone, onTone: DARK };
}

// ---- Capas ----

export type Art = { image: HTMLImageElement; box: Box };
export type Arts = ReadonlyMap<string, Art>;

/** Direto do Google a imagem travaria o desenho: o navegador não deixa salvar. Ela vem pelo app. */
const artSrc = (b: RetroBook) => {
  const src = coverSrc(b.coverUrl!);
  return src.startsWith("/capa/") ? src : `/api/cover-file?book=${b.id}`;
};

export async function loadArt(b: RetroBook): Promise<Art | null> {
  if (!b.coverUrl) return null;
  const image = new Image();
  image.src = artSrc(b);
  try {
    await image.decode();
  } catch {
    return null;
  }
  const scale = Math.min(1, 160 / Math.max(image.naturalWidth, image.naturalHeight));
  const [w, h] = [Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale))];
  const small = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const paint = small.getContext("2d", { willReadFrequently: true })!;
  paint.fillStyle = "#fff";
  paint.fillRect(0, 0, w, h);
  paint.drawImage(image, 0, 0, w, h);
  return { image, box: findBook(paint.getImageData(0, 0, w, h).data, w, h) ?? WHOLE };
}

// ---- Desenho ----

/** Cada parte entra um pouco depois da anterior. Em 1 a imagem está pronta. */
const STEP = 90;
const RISE = 620;
export const DURATION = 2200;

export class Pen {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly paint: Paint,
    readonly font: string,
    readonly arts: Arts,
    /** Milissegundos desde que a imagem abriu. */
    readonly time: number,
  ) {}

  /** De 0 a 1, com freada no fim. */
  progress(order: number) {
    const t = Math.min(1, Math.max(0, (this.time - order * STEP) / RISE));
    return 1 - (1 - t) ** 4;
  }

  enter(order: number, draw: () => void) {
    const p = this.progress(order);
    if (p <= 0) return;
    this.ctx.save();
    this.ctx.globalAlpha = p;
    this.ctx.translate(0, (1 - p) * 90);
    draw();
    this.ctx.restore();
  }

  style(size: number, weight: number) {
    this.ctx.font = `${weight} ${size}px ${this.font}`;
    this.ctx.letterSpacing = `${size > 60 ? -size * 0.035 : 0}px`;
  }

  /** Quebra em linhas. A que passa do limite termina em reticências. */
  wrap(text: string, width: number, lines: number) {
    const out: string[] = [];
    let line = "";
    const words = text.split(/\s+/);
    const fits = (t: string) => this.ctx.measureText(t).width <= width;
    for (const [i, word] of words.entries()) {
      const next = line ? `${line} ${word}` : word;
      if (fits(next) || !line) line = next;
      else if (out.length + 1 < lines) {
        out.push(line);
        line = word;
      } else {
        line = `${line} ${words.slice(i).join(" ")}`;
        break;
      }
    }
    if (!fits(line)) {
      while (line.length > 1 && !fits(`${line}…`)) line = line.slice(0, -1);
      line = `${line.trimEnd()}…`;
    }
    return [...out, line];
  }

  /** Escreve a partir do topo y e devolve onde terminou. */
  text(text: string, x: number, y: number, o: { size: number; weight?: number; color?: string; width?: number; lines?: number; align?: CanvasTextAlign; leading?: number }) {
    const { size, weight = 700, color = this.paint.ink, width = INNER, lines = 1, align = "left", leading = 1.12 } = o;
    this.style(size, weight);
    this.ctx.fillStyle = color;
    this.ctx.textAlign = align;
    this.ctx.textBaseline = "alphabetic";
    const rows = this.wrap(text, width, lines);
    rows.forEach((row, i) => this.ctx.fillText(row, x, y + size * 0.82 + i * size * leading));
    return y + rows.length * size * leading;
  }

  /** O maior tamanho em que o texto cabe em uma linha. */
  sizeFor(text: string, width: number, max: number, weight: number) {
    this.style(max, weight);
    const wide = this.ctx.measureText(text).width;
    return wide > width ? Math.floor((max * width) / wide) : max;
  }

  box(x: number, y: number, w: number, h: number, radius: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, w, h, radius);
    this.ctx.fill();
  }

  score(value: number, right: number, middle: number, size: number) {
    const label = formatScore(value);
    this.style(size, 750);
    const w = Math.max(size * 1.9, this.ctx.measureText(label).width + size * 1.1);
    const h = size * 1.6;
    this.box(right - w, middle - h / 2, w, h, h / 2, this.paint.tone(0));
    this.text(label, right - w / 2, middle - size * 0.47, { size, weight: 750, color: this.paint.onTone, align: "center" });
  }

  /** Capa com centro em cx, cy. Sem imagem, desenha uma com título e autor. */
  cover(b: RetroBook, cx: number, cy: number, w: number, turn = 0) {
    const { ctx } = this;
    const h = w * 1.5;
    const radius = w * 0.05;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.save();
    ctx.shadowColor = "#00000059";
    ctx.shadowBlur = w * 0.14;
    ctx.shadowOffsetY = w * 0.05;
    this.box(-w / 2, -h / 2, w, h, radius, "#e4e4e8");
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, radius);
    ctx.clip();
    const art = this.arts.get(b.id);
    if (art) {
      const { naturalWidth, naturalHeight } = art.image;
      let [sx, sy, sw, sh] = [art.box.x * naturalWidth, art.box.y * naturalHeight, art.box.w * naturalWidth, art.box.h * naturalHeight];
      // Estica até 15% para não cortar o título. O que passar disso é cortado por igual.
      const shape = sw / sh;
      const wanted = Math.min(1.15 / 1.5, Math.max(1 / 1.15 / 1.5, shape));
      if (shape > wanted) [sx, sw] = [sx + (sw - sh * wanted) / 2, sh * wanted];
      else if (shape < wanted) [sy, sh] = [sy + (sh - sw / wanted) / 2, sw / wanted];
      ctx.drawImage(art.image, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
    } else {
      const pad = w * 0.09;
      this.text(b.title, -w / 2 + pad, -h / 2 + pad, { size: w * 0.125, weight: 600, color: DARK, width: w - pad * 2, lines: 6 });
      this.text(b.author, -w / 2 + pad, h / 2 - pad - w * 0.1, { size: w * 0.08, weight: 450, color: "#17171ab3", width: w - pad * 2 });
    }
    ctx.restore();
  }

  /** Grade centrada que ocupa a área, com as capas do maior tamanho possível. */
  wall(books: RetroBook[], y: number, height: number, order: number, max = 24) {
    const shown = books.slice(0, max);
    const gap = 26;
    let best = { columns: 1, w: 0 };
    for (let columns = 1; columns <= 6; columns++) {
      const rows = Math.ceil(shown.length / columns);
      const w = Math.min((INNER - gap * (columns - 1)) / columns, (height - gap * (rows - 1)) / rows / 1.5, 420);
      if (w > best.w) best = { columns, w };
    }
    const { columns, w } = best;
    const rows = Math.ceil(shown.length / columns);
    const top = y + (height - rows * w * 1.5 - (rows - 1) * gap) / 2;
    shown.forEach((b, i) => {
      const row = Math.floor(i / columns);
      const inRow = Math.min(columns, shown.length - row * columns);
      const left = (WIDTH - inRow * w - (inRow - 1) * gap) / 2;
      this.enter(order + i * 0.5, () => this.cover(b, left + (i % columns) * (w + gap) + w / 2, top + row * (w * 1.5 + gap) + w * 0.75, w));
    });
  }

  /** Leque de até cinco capas, com a primeira na frente. */
  fan(books: RetroBook[], cy: number, w: number, order: number) {
    const shown = books.slice(0, 5);
    const spots = shown.map((b, i) => ({ b, i, side: i === 0 ? 0 : i % 2 ? Math.ceil(i / 2) : -i / 2 }));
    // Com um número par de capas o leque pende para um lado; isto traz de volta ao centro.
    const shift = (Math.max(...spots.map((s) => s.side)) + Math.min(...spots.map((s) => s.side))) / 2;
    for (const { b, i, side } of spots.reverse()) {
      const at = side - shift;
      const open = this.progress(order + 1 + i);
      this.enter(order + i * 0.6, () =>
        this.cover(b, WIDTH / 2 + at * w * 0.52 * open, cy + Math.abs(at) * w * 0.12, w * (1 - Math.abs(side) * 0.1), at * 8 * open),
      );
    }
  }
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;

export type Slide = { key: string; alt: string; draw: (pen: Pen) => void };
type Input = { summary: Summary; period: Period; name: string; /** Só com a conta de quase todos os livros. */ pages: number | null };

/** As imagens que fazem sentido para o que a pessoa leu. A de resumo sempre fecha. */
export function slidesOf({ summary, period, name, pages }: Input): Slide[] {
  const { books, ranked, genres, authors, topAuthor } = summary;
  const { lines } = periodName(period);
  const total = plural(books.length, "livro", "livros");
  const read = books.length === 1 ? "livro lido" : "livros lidos";
  const withCover = [...books].sort((a, b) => Number(Boolean(b.coverUrl)) - Number(Boolean(a.coverUrl)));
  const stars = [...ranked, ...withCover.filter((b) => b.score === null)];
  const facts = [
    pages ? `cerca de ${pages.toLocaleString("pt-BR")} páginas` : "",
    authors ? plural(authors, "autor", "autores") : "",
    genres.length > 1 ? plural(genres.length, "gênero", "gêneros") : "",
  ].filter(Boolean);
  const best = ranked[0];

  const slides: (Slide | false | undefined)[] = [
    {
      key: "abertura",
      alt: `${lines.join(" ")}, por ${name}`,
      draw: (p) => {
        p.enter(0, () => p.text(name, EDGE, TOP, { size: 46, weight: 600, color: p.paint.soft }));
        p.enter(1, () => p.text(lines[0], EDGE, 370, { size: 120, weight: 750 }));
        const size = p.sizeFor(lines[1], INNER, 370, 800);
        p.enter(2, () => p.text(lines[1], EDGE - size * 0.03, 505, { size, weight: 800, color: p.paint.tone(0), width: WIDTH }));
        p.enter(3, () => p.text(lines[2], EDGE, 505 + size * 0.95, { size: 120, weight: 750 }));
        p.fan(stars, 1290, 380, 4);
      },
    },
    {
      key: "numero",
      alt: `${plural(books.length, read, read)}${facts.length ? `: ${facts.join(", ")}` : ""}`,
      draw: (p) => {
        // O número sobe contando.
        const n = Math.max(1, Math.round(books.length * p.progress(2)));
        p.enter(0, () => p.text(n.toLocaleString("pt-BR"), EDGE - 12, TOP, { size: 330, weight: 800, color: p.paint.tone(0) }));
        p.enter(1, () => p.text(read, EDGE, 580, { size: 92, weight: 750 }));
        facts.forEach((f, i) => p.enter(2 + i, () => p.text(f, EDGE, 700 + i * 58, { size: 44, weight: 500, color: p.paint.soft })));
        const y = 730 + facts.length * 58;
        p.wall(withCover, y, BOTTOM - y, 5);
      },
    },
    best && {
      key: "favorito",
      alt: `Meu favorito: ${best.title}, de ${best.author || "autor desconhecido"}, nota ${formatScore(best.score!)}`,
      draw: (p) => {
        p.enter(0, () => p.text("Meu favorito", WIDTH / 2, TOP, { size: 96, weight: 750, align: "center" }));
        p.enter(1, () => {
          p.ctx.fillStyle = p.paint.tone(0);
          p.ctx.beginPath();
          p.ctx.arc(WIDTH / 2, 800, 400, 0, Math.PI * 2);
          p.ctx.fill();
        });
        p.enter(2, () => p.cover(best, WIDTH / 2, 800, 500, -3));
        const end = { y: 1255 };
        p.enter(4, () => {
          end.y = p.text(best.title, WIDTH / 2, 1255, { size: 72, weight: 750, align: "center", lines: 2 });
        });
        p.enter(5, () => p.text(best.author, WIDTH / 2, end.y + 12, { size: 46, weight: 500, color: p.paint.soft, align: "center" }));
        p.enter(6, () => {
          p.style(60, 750);
          const w = Math.max(114, p.ctx.measureText(formatScore(best.score!)).width + 66);
          p.score(best.score!, WIDTH / 2 + w / 2, end.y + 145, 60);
        });
      },
    },
    ranked.length >= 3 && {
      key: "ranking",
      alt: `Minhas melhores leituras: ${ranked.slice(0, 5).map((b) => `${b.title}, nota ${formatScore(b.score!)}`).join("; ")}`,
      draw: (p) => {
        const top = ranked.slice(0, 5);
        p.enter(0, () => p.text("Minhas melhores leituras", EDGE, TOP, { size: 96, weight: 750, lines: 2, leading: 1.05 }));
        const [start, step] = [540, 208];
        top.forEach((b, i) =>
          p.enter(1 + i * 1.3, () => {
            const middle = start + i * step + step / 2;
            p.text(String(i + 1), EDGE + 30, middle - 38, { size: 80, weight: 800, color: p.paint.tone(0), align: "center" });
            p.cover(b, EDGE + 160, middle, 118);
            p.style(44, 700);
            const width = INNER - 250 - 150;
            const rows = p.wrap(b.title, width, 2).length;
            const y = middle - (rows * 50 + 44) / 2;
            p.text(b.title, EDGE + 250, y, { size: 44, weight: 700, width, lines: 2 });
            p.text(b.author, EDGE + 250, y + rows * 50 + 6, { size: 34, weight: 450, color: p.paint.soft, width });
            p.score(b.score!, WIDTH - EDGE, middle, 46);
          }),
        );
      },
    },
    genres.length >= 2 && {
      key: "generos",
      alt: `O que eu mais li: ${genres.slice(0, 5).map((g) => `${g.name}, ${g.n}`).join("; ")}`,
      draw: (p) => {
        const top = genres.slice(0, 5);
        p.enter(0, () => p.text("O que eu mais li", EDGE, TOP, { size: 96, weight: 750, lines: 2 }));
        const step = Math.min(220, (BOTTOM - 480) / top.length);
        top.forEach((g, i) => {
          const y = 480 + i * step;
          p.enter(1 + i, () => {
            p.text(g.name, EDGE, y, { size: 52, weight: 700, width: INNER - 120 });
            p.text(String(g.n), WIDTH - EDGE, y, { size: 52, weight: 700, color: p.paint.soft, align: "right" });
            p.box(EDGE, y + 76, INNER, 64, 32, p.paint.wash);
            p.box(EDGE, y + 76, Math.max(64, INNER * (g.n / top[0]!.n) * p.progress(3 + i)), 64, 32, p.paint.tone(i));
          });
        });
      },
    },
    topAuthor !== null && {
      key: "autor",
      alt: `Quem mais me acompanhou: ${topAuthor.name}, ${plural(topAuthor.n, "livro", "livros")}`,
      draw: (p) => {
        p.enter(0, () => p.text("Quem mais me acompanhou", EDGE, TOP, { size: 60, weight: 600, color: p.paint.soft }));
        const end = { y: 380 };
        p.enter(1, () => {
          end.y = p.text(topAuthor.name, EDGE, 370, { size: 140, weight: 800, color: p.paint.tone(0), lines: 3, leading: 1.02 });
        });
        p.enter(2, () => p.text(plural(topAuthor.n, "livro", "livros"), EDGE, end.y + 25, { size: 72, weight: 700 }));
        p.fan(topAuthor.books, 1230, 380, 3);
      },
    },
    {
      key: "resumo",
      alt: `Resumo: ${lines.join(" ")}, ${total}${best ? `, favorito ${best.title}` : ""}`,
      draw: (p) => {
        p.enter(0, () => p.text(lines.join(" "), EDGE, TOP - 10, { size: p.sizeFor(lines.join(" "), INNER, 92, 800), weight: 800 }));
        p.enter(1, () => p.text(name, EDGE, 375, { size: 42, weight: 500, color: p.paint.soft }));
        const rows = [
          [total, "Eu li"],
          pages && [`cerca de ${pages.toLocaleString("pt-BR")}`, "Páginas"],
          best && [best.title, "Favorito"],
          genres[0] && [genres[0].name, "Gênero"],
          topAuthor && [topAuthor.name, "Autor"],
        ].filter((r): r is [string, string] => Boolean(r));
        const height = rows.length * 92 + 50;
        p.wall(stars, 450, BOTTOM - height - 40 - 450, 2, 12);
        p.enter(7, () => {
          p.box(EDGE, BOTTOM - height, INNER, height, 44, p.paint.wash);
          rows.forEach(([value, label], i) => {
            const y = BOTTOM - height + 50 + i * 92;
            p.text(label, EDGE + 45, y + 6, { size: 36, weight: 500, color: p.paint.soft });
            p.text(value, WIDTH - EDGE - 45, y, { size: 44, weight: 700, align: "right", width: INNER - 290 });
          });
        });
      },
    },
  ];
  return slides.filter((s): s is Slide => Boolean(s));
}

/** A cor de fundo da imagem, para o resto da tela continuar igual. */
export const backgroundOf = (look: Look, index: number) => paintOf(look, index).bg;

export type Scene = { slide: Slide; index: number; look: Look; font: string; arts: Arts };

export function drawSlide(canvas: HTMLCanvasElement, scene: Scene, time = Infinity) {
  if (canvas.width !== WIDTH) [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = backgroundOf(scene.look, scene.index);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawContent(ctx, scene, time);
}

/** A imagem sem o fundo, para o vídeo pôr as capas passando atrás. */
export function drawContent(ctx: CanvasRenderingContext2D, { slide, index, look, font, arts }: Scene, time = Infinity) {
  const paint = paintOf(look, index);
  const pen = new Pen(ctx, paint, font, arts, time);
  slide.draw(pen);
  pen.text("estante", WIDTH / 2, BOTTOM + 55, { size: 40, weight: 650, color: paint.soft, align: "center" });
}

/** A imagem pronta, para mandar ou baixar. */
export async function slideFile(scene: Scene, name: string) {
  const canvas = document.createElement("canvas");
  drawSlide(canvas, scene);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.93));
  if (!blob) throw new Error("O navegador não gerou a imagem.");
  return new File([blob], name, { type: "image/jpeg" });
}

/** Uma coluna de capas em pé, para passar atrás do vídeo. Desenhada uma vez só. */
export function coverColumn(books: RetroBook[], arts: Arts, look: Look, font: string, width: number, gap: number) {
  const step = width * 1.5 + gap;
  const canvas = Object.assign(document.createElement("canvas"), { width, height: Math.round(step * books.length) });
  const pen = new Pen(canvas.getContext("2d")!, paintOf(look, 0), font, arts, Infinity);
  books.forEach((b, i) => pen.cover(b, width / 2, i * step + step / 2, width));
  return canvas;
}
