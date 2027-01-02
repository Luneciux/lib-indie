import type { ReadDay } from "./checkins";
import { bubbles, finishedByMonth, likeThing, longestRun, periodName, thickness, USUAL_PAGES, type Period, type RetroBook, type Summary } from "./retro";
import { BADGE_TONES, BOTTOM, DARK, EDGE, INNER, TOP, WIDTH, type Pen, type Slide } from "./retro-draw";
import { buildReader } from "./reader-type";
import { formatScore } from "./review-score";
import { strength } from "./squares";

// As partes da retrospectiva. Cada uma só aparece quando há o que contar.

export type RetroBadge = { id: string; name: string; icon: string; tone: string; level: number };
/** As badges valem desde sempre, e não só no período. */
export type RetroBadges = { /** As que aparecem, das melhores para as outras. */ shown: RetroBadge[]; count: number; level: number };

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : (names[0] ?? ""));
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** Terminam antes de a animação acabar, mesmo com muitos itens. */
const LAST = 16;
const stagger = (first: number, i: number, n: number) => first + i * Math.min(1, (LAST - first) / Math.max(1, n));

type Input = {
  summary: Summary;
  period: Period;
  name: string;
  /** Só com a conta de quase todos os livros. */
  pages: number | null;
  /** As páginas de cada livro de que se sabe. */
  sizes: Record<string, number>;
  days: ReadDay[];
  badges: RetroBadges;
  /** Hoje, para o calendário não cobrar o que ainda não chegou. */
  today: string;
};

/** Um título grande e, embaixo, uma linha menor. Devolve onde terminou. */
function heading(p: Pen, title: string, under: string, lines = 1) {
  const end = { y: TOP + 110 };
  p.enter(0, () => {
    const size = lines > 1 ? 96 : p.sizeFor(title, INNER, 104, 800);
    end.y = p.text(title, EDGE, TOP, { size, weight: 800, lines, leading: 1.05 });
  });
  if (under) p.enter(1, () => (end.y = p.text(under, EDGE, end.y + 14, { size: 44, weight: 500, color: p.paint.soft, lines: 2, leading: 1.25 })));
  return end.y;
}

function pileSlide(books: RetroBook[], sizes: Record<string, number>): Slide | false {
  const known = books.filter((b) => sizes[b.id]);
  if (books.length < 3 || known.length < books.length / 2) return false;
  const pagesOf = (b: RetroBook) => sizes[b.id] ?? USUAL_PAGES;
  const cm = Math.round(books.reduce((n, b) => n + thickness(pagesOf(b)), 0));
  const like = likeThing(cm);
  const thick = known.reduce((a, b) => (sizes[b.id]! > sizes[a.id]! ? b : a));
  const under = `${like ? `É ${like}. ` : ""}O mais grosso: ${thick.title}, com ${plural(sizes[thick.id]!, "página", "páginas")}.`;
  const shown = books.slice(-12);
  const hiddenOnes = books.length - shown.length;
  return {
    key: "pilha",
    label: "Pilha de livros",
    alt: `Empilhados, os meus livros dão uns ${cm} cm. ${under}`,
    draw: (p) => {
      p.enter(0, () => p.text("Empilhados, eles dão uns", EDGE, TOP, { size: 60, weight: 650, color: p.paint.soft }));
      p.enter(1, () => p.text(`${cm.toLocaleString("pt-BR")} cm`, EDGE - 8, TOP + 78, { size: 210, weight: 800, color: p.paint.tone(0) }));
      p.enter(2, () => p.text(under, EDGE, TOP + 330, { size: 42, weight: 500, color: p.paint.soft, lines: 3, leading: 1.25 }));
      const floor = BOTTOM - (hiddenOnes ? 64 : 10);
      const room = floor - (TOP + 520);
      const gap = 6;
      // Até na lombada mais fina o título cabe. O que sobra da altura vai para as grossas.
      const thin = 54;
      const extra = shown.map((b) => Math.min(110, pagesOf(b) / 7));
      const scale = Math.min(1, (room - (gap + thin) * shown.length) / extra.reduce((a, b) => a + b, 0));
      let bottom = floor;
      shown.forEach((b, i) => {
        const h = thin + extra[i]! * scale;
        const seed = [...b.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
        const w = INNER * (0.78 + (seed % 20) / 100);
        const x = (WIDTH - w) / 2 + ((seed >> 5) % 5) * 12 - 24;
        const y = bottom - h;
        bottom = y - gap;
        // Cada um cai de cima no lugar.
        const fall = p.progress(stagger(3, i, shown.length));
        if (fall <= 0) return;
        p.ctx.save();
        p.ctx.globalAlpha = Math.min(1, fall * 2);
        p.ctx.translate(0, (fall - 1) * 420);
        const back = p.paint.tone(i);
        p.box(x, y, w, h, 10, back);
        p.box(x + 26, y, 8, h, 0, "#00000030");
        p.box(x + w - 34, y, 8, h, 0, "#00000030");
        const size = Math.min(40, h * 0.58);
        p.text(b.title, x + 60, y + h / 2 - size * 0.5, { size, weight: 700, color: p.paint.onTone, width: w - 120 });
        p.ctx.restore();
      });
      if (hiddenOnes) p.enter(4, () => p.text(`e mais ${hiddenOnes} embaixo`, WIDTH / 2, BOTTOM - 42, { size: 38, weight: 500, color: p.paint.soft, align: "center" }));
    },
  };
}

function daysSlide(all: ReadDay[], period: Period, today: string): Slide | false {
  if (period === "tudo") return false;
  const days = new Map(all.filter((d) => d.day.startsWith(period)).map((d) => [d.day, d]));
  const isYear = period.length === 4;
  if (days.size < (isYear ? 5 : 3)) return false;
  const hours = Math.round([...days.values()].reduce((n, d) => n + d.minutes, 0) / 60);
  const run = longestRun([...days.keys()]);
  const under = [hours ? plural(hours, "hora de leitura", "horas de leitura") : "", run > 1 ? `${run} dias seguidos` : ""].filter(Boolean).join(" e ");
  const months = isYear ? MONTHS.map((_, i) => `${period}-${String(i + 1).padStart(2, "0")}`) : [period];
  const columns = isYear ? 3 : 1;
  return {
    key: "dias",
    label: "Dias com livro",
    alt: `${plural(days.size, "dia com livro", "dias com livro")}${under ? `: ${under}` : ""}`,
    draw: (p) => {
      p.enter(0, () => p.text(Math.max(1, Math.round(days.size * p.progress(1))).toLocaleString("pt-BR"), EDGE - 8, TOP - 10, { size: 210, weight: 800, color: p.paint.tone(0) }));
      p.enter(1, () => p.text(days.size === 1 ? "dia com livro" : "dias com livro", EDGE, TOP + 205, { size: 76, weight: 750 }));
      if (under) p.enter(2, () => p.text(under, EDGE, TOP + 300, { size: 44, weight: 500, color: p.paint.soft }));
      const top = TOP + 400;
      const gap = isYear ? 54 : 0;
      const wide = (INNER - gap * (columns - 1)) / columns;
      const cell = wide / 7;
      const tall = isYear ? (BOTTOM - top) / 4 : 0;
      months.forEach((month, m) => {
        const [x, y] = [EDGE + (m % columns) * (wide + gap), top + Math.floor(m / columns) * tall];
        const count = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
        const first = new Date(`${month}-01T12:00:00Z`).getUTCDay();
        // Em um ano, a altura de cada mês manda no quadradinho.
        const h = isYear ? Math.min(cell, (tall - 62) / 6) : cell;
        p.enter(stagger(3, m, 12), () => {
          if (isYear) p.text(MONTHS[m]!, x, y, { size: 30, weight: 600, color: p.paint.soft, width: wide });
          for (let d = 1; d <= count; d++) {
            const day = `${month}-${String(d).padStart(2, "0")}`;
            const at = first + d - 1;
            const [cx, cy] = [x + (at % 7) * cell, y + (isYear ? 42 : 0) + Math.floor(at / 7) * h];
            const force = strength(days.get(day));
            const pad = isYear ? 2.5 : 8;
            const draw = (color: string) => p.box(cx + pad, cy + pad, cell - pad * 2, h - pad * 2, (h - pad * 2) * 0.28, color);
            if (!force) p.ctx.globalAlpha *= day > today ? 0.45 : 1;
            draw(p.paint.wash);
            if (!force && day > today) p.ctx.globalAlpha /= 0.45;
            if (force) {
              const before = p.ctx.globalAlpha;
              p.ctx.globalAlpha = before * (0.4 + force * 0.15);
              draw(p.paint.tone(0));
              p.ctx.globalAlpha = before;
            }
            if (!isYear) p.text(String(d), cx + cell / 2, cy + h / 2 - 20, { size: 40, weight: 650, color: force > 1 ? p.paint.onTone : p.paint.soft, align: "center" });
          }
        });
      });
    },
  };
}

function monthsSlide(books: RetroBook[], period: Period): Slide | false {
  if (period.length !== 4) return false;
  const { columns, undated } = finishedByMonth(books, period);
  const counts = columns.map((c) => c.length);
  const most = Math.max(...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  if (total < 4 || counts.filter(Boolean).length < 2) return false;
  const best = counts.flatMap((n, i) => (n === most ? [MONTHS[i]!] : []));
  const title = best.length === 1 ? `Meu melhor mês foi ${best[0]}` : "Meu ano, mês a mês";
  const under = best.length === 1 ? `${plural(most, "livro terminado", "livros terminados")} nele` : best.length < 4 ? `${list(best)} empatados, com ${plural(most, "livro", "livros")} cada` : "";
  return {
    key: "meses",
    label: "Mês a mês",
    alt: `${title}. Livros por mês: ${counts.flatMap((n, i) => (n ? [`${MONTHS[i]}, ${n}`] : [])).join("; ")}`,
    draw: (p) => {
      const top = heading(p, title, under, 2) + 40;
      // Um semestre em cima e o outro embaixo.
      const tall = (BOTTOM - (undated ? 70 : 10) - top) / 2;
      const step = INNER / 6;
      const w = step - 22;
      const h = w * 1.5;
      // Com muitos no mês, um cobre um pedaço do outro.
      const rise = most > 1 ? Math.min(62, (tall - 130 - h) / (most - 1)) : 0;
      columns.forEach((column, m) => {
        const x = EDGE + (m % 6) * step + step / 2;
        const floor = top + (m < 6 ? 1 : 2) * tall - 62;
        // O de trás primeiro, para o da frente ficar inteiro.
        column.forEach((_, i) => {
          const back = column.length - 1 - i;
          p.enter(stagger(2, m * 0.7 + i, 14), () => p.cover(column[back]!, x, floor - h / 2 - back * rise, w));
        });
        p.enter(2, () => {
          if (column.length) p.text(String(column.length), x, floor - h - (column.length - 1) * rise - 56, { size: 42, weight: 750, align: "center" });
          else p.box(x - w / 2, floor - 8, w, 8, 4, p.paint.wash);
          const on = best.length < 4 && column.length === most;
          p.text(MONTHS[m]!.slice(0, 3), x, floor + 18, { size: 34, weight: on ? 750 : 500, color: on ? p.paint.ink : p.paint.soft, align: "center", width: step });
        });
      });
      if (undated) p.enter(3, () => p.text(`${plural(undated, "livro", "livros")} sem o mês certo`, EDGE, BOTTOM - 40, { size: 34, weight: 500, color: p.paint.soft }));
    },
  };
}

const MOST_GENRES = 10;
function genresSlide({ genres, books }: Summary): Slide | false {
  if (genres.length < 2) return false;
  const top = genres.length > MOST_GENRES ? genres.slice(0, MOST_GENRES - 1) : genres;
  const rest = genres.slice(top.length);
  const unknown = books.filter((b) => !b.genre).length;
  return {
    key: "generos",
    label: "Gêneros",
    alt: `O que eu mais li: ${genres.map((g) => `${g.name}, ${g.n}`).join("; ")}`,
    draw: (p) => {
      const start = heading(p, "O que eu mais li", `Passeei por ${genres.length} gêneros`) + 60;
      const foot = rest.length ? `E mais: ${list(rest.map((g) => g.name))}` : unknown ? `${plural(unknown, "livro", "livros")} sem gênero` : "";
      const step = Math.min(200, (BOTTOM - (foot ? 110 : 0) - start) / top.length);
      const size = Math.min(52, Math.max(38, step * 0.34));
      const bar = Math.min(64, step * 0.34);
      top.forEach((g, i) => {
        const y = start + i * step;
        p.enter(stagger(1, i, top.length), () => {
          p.text(g.name, EDGE, y, { size, weight: 700, width: INNER - 120 });
          p.text(String(g.n), WIDTH - EDGE, y, { size, weight: 700, color: p.paint.soft, align: "right" });
          const at = y + size * 1.2;
          p.box(EDGE, at, INNER, bar, bar / 2, p.paint.wash);
          p.box(EDGE, at, Math.max(bar, INNER * (g.n / top[0]!.n) * p.progress(stagger(2, i, top.length))), bar, bar / 2, p.paint.tone(i));
        });
      });
      if (foot) p.enter(6, () => p.text(foot, EDGE, BOTTOM - 84, { size: 36, weight: 500, color: p.paint.soft, lines: 2, leading: 1.2 }));
    },
  };
}

function themesSlide({ themes }: Summary): Slide | false {
  const shown = themes.slice(0, 10);
  if (shown.length < 3) return false;
  const [y, height] = [TOP + 190, BOTTOM - TOP - 190];
  const placed = bubbles(shown, INNER + 60, height);
  return {
    key: "temas",
    label: "Assuntos",
    alt: `Do que falavam os meus livros: ${shown.map((t) => `${t.name}, ${t.n}`).join("; ")}`,
    draw: (p) => {
      heading(p, "Do que eles falavam", "");
      placed.forEach((b, i) => {
        const grow = p.progress(stagger(1, i, placed.length));
        if (grow <= 0) return;
        const { ctx } = p;
        ctx.save();
        ctx.globalAlpha = grow;
        ctx.translate(EDGE - 30 + b.x, y + b.y);
        ctx.scale(0.6 + grow * 0.4, 0.6 + grow * 0.4);
        p.box(-b.r, -b.r, b.r * 2, b.r * 2, b.r, p.paint.tone(i));
        const width = b.r * 1.62;
        // A palavra mais comprida manda no tamanho.
        const size = Math.min(...b.name.split(" ").map((word) => p.sizeFor(word, width, b.r * 0.4, 750)));
        p.style(size, 750);
        const rows = p.wrap(b.name, width, 3).length;
        const small = Math.max(28, b.r * 0.2);
        const tall = rows * size * 1.05 + small * 1.1;
        p.text(b.name, 0, -tall / 2, { size, weight: 750, color: p.paint.onTone, width, lines: 3, align: "center", leading: 1.05 });
        ctx.globalAlpha = grow * 0.75;
        p.text(plural(b.n, "livro", "livros"), 0, tall / 2 - small, { size: small, weight: 550, color: p.paint.onTone, width, align: "center" });
        ctx.restore();
      });
    },
  };
}

function readerSlide({ genres, books }: Summary, period: Period): Slide | false {
  if (books.length < 3) return false;
  const reader = buildReader({ genres: [], loved: null, picks: null, pace: "" }, { count: books.length, genres: Object.fromEntries(genres.map((g) => [g.name, g.n])), known: {} });
  if (reader.empty) return false;
  const when = period === "tudo" ? "Como leitor, eu sou" : period.length === 4 ? `Em ${period}, eu fui` : `Em ${MONTHS[Number(period.slice(5)) - 1]}, eu fui`;
  const mix = reader.mix.slice(0, 5);
  return {
    key: "leitor",
    label: "Tipo de leitor",
    alt: `${when}: ${reader.name}. ${reader.text} ${mix.map((m) => `${m.name}, ${m.percent}%`).join("; ")}`,
    draw: (p) => {
      p.enter(0, () => p.text(when, EDGE, TOP, { size: 60, weight: 600, color: p.paint.soft }));
      let end = TOP + 100;
      p.enter(1, () => {
        end = p.text(reader.name, EDGE, TOP + 100, { size: 150, weight: 800, color: p.paint.tone(0), lines: 3, leading: 1 });
      });
      p.enter(2, () => {
        end = p.text(reader.text, EDGE, end + 45, { size: 56, weight: 600, lines: 4, leading: 1.25 });
      });
      if (mix.length < 2) return;
      // Um frasco com a mistura: cada família enche a sua parte.
      const [h, y] = [110, BOTTOM - mix.length * 76 - 170];
      p.enter(4, () => p.text("A minha mistura", EDGE, y - 75, { size: 42, weight: 650, color: p.paint.soft }));
      p.enter(5, () => {
        p.ctx.beginPath();
        p.ctx.roundRect(EDGE, y, INNER * p.progress(6), h, 36);
        p.ctx.clip();
        let x = EDGE;
        mix.forEach((m, i) => {
          const w = (INNER * m.percent) / mix.reduce((n, a) => n + a.percent, 0);
          p.ctx.globalAlpha = mixFade(p, i);
          p.box(x, y, w + 1, h, 0, p.paint.tone(i));
          x += w;
        });
      });
      mix.forEach((m, i) =>
        p.enter(6 + i, () => {
          const row = y + h + 50 + i * 76;
          p.ctx.save();
          p.ctx.globalAlpha *= mixFade(p, i);
          p.box(EDGE, row, 40, 40, 20, p.paint.tone(i));
          p.ctx.restore();
          p.text(m.name, EDGE + 64, row - 2, { size: 44, weight: 650, width: INNER - 220 });
          p.text(`${m.percent}%`, WIDTH - EDGE, row - 2, { size: 44, weight: 650, color: p.paint.soft, align: "right" });
        }),
      );
    },
  };
}
/** No visual colorido as partes têm a mesma cor, e o que muda é a força. */
const mixFade = (p: Pen, i: number) => (p.paint.tone(0) === p.paint.tone(1) ? 1 - i * 0.18 : 1);

const MOST_BADGES = 12;
/** As de nível mais alto, metade das que crescem com a leitura e metade das coisas feitas. */
export function pickBadges(growing: RetroBadge[], todos: RetroBadge[]): RetroBadge[] {
  const won = (all: RetroBadge[]) => all.filter((b) => b.level > 0).sort((a, b) => b.level - a.level);
  const [a, b] = [won(growing), won(todos)];
  const half = MOST_BADGES / 2;
  const fromB = Math.min(b.length, Math.max(half, MOST_BADGES - a.length));
  return [...a.slice(0, MOST_BADGES - fromB), ...b.slice(0, fromB)].sort((x, y) => y.level - x.level).map(({ id, name, icon, tone, level }) => ({ id, name, icon, tone, level }));
}

function badgesSlide({ shown, count, level }: RetroBadges): Slide | false {
  if (!shown.length) return false;
  const rest = count - shown.length;
  return {
    key: "badges",
    label: "Badges",
    alt: `${plural(count, "badge ganha", "badges ganhas")} até hoje, no nível ${level}: ${list(shown.map((b) => b.name))}`,
    draw: (p) => {
      const coloured = p.paint.tone(0) === p.paint.tone(1);
      const start = heading(p, count === 1 ? "Minha badge" : `Minhas ${count} badges`, `Até hoje. Já estou no nível ${level}.`) + 70;
      const columns = shown.length > 4 ? 3 : Math.min(2, shown.length);
      const rows = Math.ceil(shown.length / columns);
      const room = BOTTOM - (rest ? 60 : 0) - start;
      const step = Math.min(room / rows, 420);
      const r = Math.min(INNER / columns / 2 - 40, (step - 100) / 2);
      const top = start + (room - step * rows) / 2;
      shown.forEach((b, i) => {
        const row = Math.floor(i / columns);
        const inRow = Math.min(columns, shown.length - row * columns);
        const wide = INNER / columns;
        const x = WIDTH / 2 + ((i % columns) - (inRow - 1) / 2) * wide;
        const y = top + row * step + r;
        const grow = p.progress(stagger(2, i, shown.length));
        p.enter(stagger(2, i, shown.length), () => {
          p.ctx.save();
          p.ctx.translate(x, y);
          p.ctx.scale(0.5 + grow * 0.5, 0.5 + grow * 0.5);
          p.medal(b, 0, 0, r, coloured ? DARK : (BADGE_TONES[b.tone] ?? BADGE_TONES.main!), coloured ? p.paint.bg : DARK, { back: p.paint.bg === "#0f0f11" ? "#fff" : coloured ? "#fff" : DARK, front: p.paint.bg === "#0f0f11" || coloured ? DARK : "#fff" });
          p.ctx.restore();
          p.text(b.name, x, y + r + 20, { size: 34, weight: 650, width: wide - 24, lines: 2, align: "center", leading: 1.1 });
        });
      });
      if (rest > 0) p.enter(8, () => p.text(`e mais ${rest}`, WIDTH / 2, BOTTOM - 40, { size: 38, weight: 500, color: p.paint.soft, align: "center" }));
    },
  };
}

const MOST_LINES = 11;
/** O ano como um cupom de mercado, saindo da impressora. */
function receiptSlide(books: RetroBook[], period: Period, name: string, pages: number | null): Slide | false {
  if (books.length < 3) return false;
  const shown = books.length > MOST_LINES ? books.slice(0, MOST_LINES - 1) : books;
  const rest = books.length - shown.length;
  const title = periodName(period);
  return {
    key: "cupom",
    label: "Cupom de leitura",
    alt: `Cupom de leitura, ${title.label}: ${shown.map((b) => b.title).join("; ")}${rest ? ` e mais ${rest}` : ""}. Total: ${plural(books.length, "livro", "livros")}`,
    draw: (p) => {
      const { ctx } = p;
      const mono = "ui-monospace, 'Roboto Mono', Menlo, Consolas, monospace";
      const [w, x, pad] = [820, (WIDTH - 820) / 2, 56];
      const line = 50;
      const lines = shown.length + (rest ? 1 : 0);
      const height = 300 + lines * line + 40 + (pages ? 3 : 2) * line + 260;
      const y = TOP - 20 + Math.max(0, (BOTTOM - TOP - height) / 2);
      // O papel desce devagar, do tempo de quase toda a animação.
      const out = Array.from({ length: 10 }, (_, i) => p.progress(i * 1.5)).reduce((a, b) => a + b, 0) / 10;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y - 40, WIDTH, (height + 120) * out + 40);
      ctx.clip();
      ctx.translate(0, (out - 1) * height * 0.25);
      // Papel com a borda picotada em cima e embaixo.
      ctx.save();
      ctx.shadowColor = "#00000050";
      ctx.shadowBlur = 50;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = "#fdfcf7";
      ctx.beginPath();
      const teeth = 41;
      const tooth = w / teeth;
      ctx.moveTo(x, y);
      for (let i = 0; i < teeth; i++) {
        ctx.lineTo(x + (i + 0.5) * tooth, y - 14);
        ctx.lineTo(x + (i + 1) * tooth, y);
      }
      ctx.lineTo(x + w, y + height);
      for (let i = teeth; i > 0; i--) {
        ctx.lineTo(x + (i - 0.5) * tooth, y + height + 14);
        ctx.lineTo(x + (i - 1) * tooth, y + height);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const write = (text: string, at: number, o: { right?: boolean; center?: boolean; size?: number; weight?: number; width?: number } = {}) => {
        const { size = 34, weight = 500, width = w - pad * 2 } = o;
        ctx.font = `${weight} ${size}px ${mono}`;
        ctx.letterSpacing = "0px";
        ctx.fillStyle = DARK;
        ctx.textAlign = o.center ? "center" : o.right ? "right" : "left";
        ctx.fillText(p.wrap(text, width, 1)[0]!, o.center ? WIDTH / 2 : o.right ? x + w - pad : x + pad, at + size * 0.82);
      };
      const rule = (at: number) => {
        ctx.fillStyle = "#17171a80";
        for (let i = x + pad; i < x + w - pad - 8; i += 20) ctx.fillRect(i, at, 11, 3);
      };
      write("ESTANTE", y + 54, { size: 76, weight: 700, center: true });
      write("cupom de leitura", y + 142, { center: true });
      write(name, y + 200, { width: 430 });
      write(title.label.toUpperCase(), y + 200, { right: true });
      rule(y + 264);
      let at = y + 294;
      shown.forEach((b, i) => {
        write(`${String(i + 1).padStart(2, "0")} ${b.title}`, at, { width: w - pad * 2 - 120 });
        if (b.score !== null) write(formatScore(b.score), at, { right: true });
        at += line;
      });
      if (rest) {
        write(`.. e mais ${plural(rest, "livro", "livros")}`, at);
        at += line;
      }
      rule(at + 6);
      at += 38;
      write("TOTAL", at, { weight: 700, size: 42 });
      write(plural(books.length, "livro", "livros"), at, { right: true, weight: 700, size: 42 });
      at += line + 6;
      if (pages) {
        write("Páginas", at);
        write(`cerca de ${pages.toLocaleString("pt-BR")}`, at, { right: true });
        at += line;
      }
      write("Pago com", at);
      write("horas de sono", at, { right: true });
      at += line + 20;
      // Código de barras de mentira, sempre igual para os mesmos livros.
      let seed = books.reduce((n, b) => (n * 31 + b.title.length) >>> 0, 7);
      for (let i = x + pad + 60; i < x + w - pad - 70; ) {
        seed = (seed * 1103515245 + 12345) >>> 0;
        const bar = 3 + ((seed >> 16) % 4) * 3;
        ctx.fillStyle = DARK;
        ctx.fillRect(i, at, bar, 96);
        i += bar + 4 + ((seed >> 20) % 3) * 4;
      }
      write("Volte sempre a ler", at + 120, { center: true });
      ctx.restore();
    },
  };
}

/** As imagens que fazem sentido para o que a pessoa leu. A de resumo sempre fecha. */
export function slidesOf({ summary, period, name, pages, sizes, days, badges, today }: Input): Slide[] {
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
      label: "Abertura",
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
      label: "Quantos livros",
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
    pileSlide(books, sizes),
    daysSlide(days, period, today),
    monthsSlide(books, period),
    best && {
      key: "favorito",
      label: "Favorito",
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
      label: "Melhores leituras",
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
    genresSlide(summary),
    themesSlide(summary),
    readerSlide(summary, period),
    topAuthor !== null && {
      key: "autor",
      label: "Autor preferido",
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
    badgesSlide(badges),
    receiptSlide(books, period, name, pages),
    {
      key: "resumo",
      label: "Resumo",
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
