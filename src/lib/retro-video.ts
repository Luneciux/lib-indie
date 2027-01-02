import { backgroundOf, coverColumn, drawContent, HEIGHT, WIDTH, type Arts, type Look, type Scene, type Slide } from "./retro-draw";
import type { RetroBook } from "./retro";

const FPS = 30;
/** Quanto cada imagem fica, em milissegundos. Com muitas, um pouco menos: um story aceita até um minuto. */
const HOLD = 4300;
const LONGEST = 58_500;
const holdOf = (slides: number) => Math.min(HOLD, Math.floor((LONGEST - INTRO) / slides));
/** No começo só as capas passam, e depois o título entra. */
const INTRO = 1300;
const LEAVE = 380;
const COLUMNS = 4;
const GAP = 36;
/** O quanto as capas aparecem atrás do texto. */
const FAINT = 0.13;

/** Do melhor para o que quase todo aparelho aguenta. */
const SIZES = [
  { width: 1080, height: 1920, bitrate: 7_000_000 },
  { width: 720, height: 1280, bitrate: 4_000_000 },
];

/** O tamanho em que este navegador grava MP4 com H.264, o formato que o Instagram aceita. Null quando não grava. */
export async function videoSize() {
  if (typeof VideoEncoder === "undefined") return null;
  const { canEncodeVideo } = await import("mediabunny");
  for (const size of SIZES) if (await canEncodeVideo("avc", size)) return size;
  return null;
}

type Input = { slides: Slide[]; books: RetroBook[]; look: Look; font: string; arts: Arts };

export const videoLength = (slides: number) => INTRO + slides * holdOf(slides);

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** Devolve quem desenha o vídeo em qualquer instante, em milissegundos. */
function director({ slides, books, look, font, arts }: Input) {
  const hold = holdOf(slides.length);
  const width = Math.round((WIDTH - GAP * (COLUMNS + 1)) / COLUMNS);
  const pool = books.filter((b) => arts.has(b.id));
  const shown = pool.length ? pool : books;
  const columns = Array.from({ length: COLUMNS }, (_, n) => {
    const start = Math.floor((n * shown.length) / COLUMNS);
    return coverColumn(Array.from({ length: Math.max(6, Math.min(8, shown.length)) }, (_, i) => shown[(start + i) % shown.length]!), arts, look, font, width, GAP);
  });
  const still = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  const held = { index: -1 };

  return (ctx: CanvasRenderingContext2D, time: number) => {
    const index = Math.min(slides.length - 1, Math.max(0, Math.floor((time - INTRO) / hold)));
    const since = time - INTRO - index * hold;
    const last = index === slides.length - 1;
    ctx.globalAlpha = 1;
    ctx.fillStyle = backgroundOf(look, index);
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // A cor da próxima chega enquanto esta sai.
    const leaving = last ? 0 : smooth((since - (hold - LEAVE)) / LEAVE);
    if (leaving) {
      ctx.globalAlpha = leaving;
      ctx.fillStyle = backgroundOf(look, index + 1);
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    ctx.globalAlpha = 1 - (1 - FAINT) * smooth((time - INTRO * 0.55) / (INTRO * 0.6));
    columns.forEach((column, n) => {
      const x = GAP + n * (width + GAP);
      const gone = (time * (0.11 + (n % 3) * 0.025)) % column.height;
      const y = n % 2 ? gone - column.height : -gone;
      for (let top = y; top < HEIGHT; top += column.height) ctx.drawImage(column, x, top);
    });

    if (since < 0) return;
    const scene: Scene = { slide: slides[index]!, index, look, font, arts };
    ctx.save();
    ctx.globalAlpha = 1 - leaving;
    ctx.translate(0, -leaving * 120);
    // Depois que tudo entrou a imagem não muda mais, e uma cópia pronta poupa o celular.
    if (since > 2300) {
      if (held.index !== index) {
        const pen = still.getContext("2d")!;
        pen.clearRect(0, 0, WIDTH, HEIGHT);
        drawContent(pen, scene);
        held.index = index;
      }
      ctx.drawImage(still, 0, 0);
    } else drawContent(ctx, scene, since);
    ctx.restore();
  };
}

/** Grava o vídeo no próprio aparelho, quadro a quadro. Nada vai para o servidor. */
export async function makeVideo(input: Input, name: string, onProgress: (share: number) => void, signal: AbortSignal) {
  const size = await videoSize();
  if (!size) throw new Error("Sem gravador de vídeo.");
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output } = await import("mediabunny");
  const canvas = Object.assign(document.createElement("canvas"), { width: size.width, height: size.height });
  const ctx = canvas.getContext("2d", { alpha: false })!;
  ctx.scale(size.width / WIDTH, size.height / HEIGHT);
  const draw = director(input);

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new CanvasSource(canvas, { codec: "avc", bitrate: size.bitrate, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  try {
    await output.start();
    const frames = Math.round((videoLength(input.slides.length) / 1000) * FPS);
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      draw(ctx, (i / FPS) * 1000);
      await source.add(i / FPS, 1 / FPS);
      if (i % 6 === 0) {
        onProgress(i / frames);
        // Deixa a tela responder entre um punhado de quadros e outro.
        await new Promise((done) => setTimeout(done, 0));
      }
    }
    await output.finalize();
  } catch (error) {
    if (output.state !== "finalized") await output.cancel().catch(() => {});
    throw error;
  }
  return new File([target.buffer!], name, { type: "video/mp4" });
}
