import { titleKey } from "./title";

/** Um livro que li, com os meses de São Paulo em que terminei ("2026-12"). Só o ano ("2026") quando não se sabe o mês, e vazio quando nem o ano. */
export type RetroBook = {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  genre: string;
  themes: string[];
  /** Quantas páginas tem, quando o app já sabe. */
  pages: number | null;
  score: number | null;
  months: string[];
  /** Os meses em que terminei de verdade, sem os marcados de uma vez. */
  dated: string[];
  /** Escondido da família: só entra na imagem se a pessoa escolher. */
  hidden: boolean;
};

/** Até quantos anos atrás dá para dizer o que leu. */
export const YEARS_BACK = 3;

/** "2026-12", "2026" ou "tudo". */
export type Period = string;
const inPeriod = (month: string, period: Period) => period === "tudo" || month.startsWith(period);

type Done = { month: string; /** Marcado como lido de uma vez: a data é a da marcação. */ marked: boolean };

/** Em que meses contar o livro. O que a pessoa disse de cada ano vale mais que as datas. */
export function monthsOf(done: Done[], said: { year: number; wasRead: boolean }[]) {
  const yes = said.filter((s) => s.wasRead).map((s) => String(s.year));
  const no = said.filter((s) => !s.wasRead).map((s) => String(s.year));
  // Se ela disse em que ano leu, a data de quem marcou depois não quer dizer nada.
  const real = done.filter((d) => !(d.marked && yes.length) && !no.includes(d.month.slice(0, 4))).map((d) => d.month);
  const months = [...real, ...yes.filter((y) => !real.some((m) => m.startsWith(y)))];
  return months.length ? [...new Set(months)] : [""];
}

/** Os livros do período, do que terminei primeiro para o último. */
export function booksIn(books: RetroBook[], period: Period) {
  const first = (b: RetroBook) => b.months.filter((m) => inPeriod(m, period)).sort()[0];
  return books
    .flatMap((b) => {
      const month = first(b);
      return month !== undefined ? [{ b, month }] : [];
    })
    .sort((a, b) => a.month.localeCompare(b.month))
    .map(({ b }) => b);
}

/** O mês de agora e os anos em que li algo. Tudo só aparece com mais de um ano. */
export function periodsOf(books: RetroBook[], month: string): Period[] {
  const months = books.flatMap((b) => b.months);
  const years = [...new Set(months.map((m) => m.slice(0, 4)))].filter(Boolean).sort().reverse();
  return [...years, ...(months.includes(month) ? [month] : []), ...(years.length > 1 || months.includes("") ? ["tudo"] : [])];
}

/** Em janeiro, a retrospectiva que a pessoa quer é a do ano que acabou. */
export function firstPeriod(periods: Period[], month: string): Period | null {
  const year = month.slice(0, 4);
  const last = String(Number(year) - 1);
  if (month.endsWith("-01") && periods.includes(last)) return last;
  return periods.includes(year) ? year : (periods[0] ?? null);
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** O nome no botão, e as três linhas do título da primeira imagem. */
export function periodName(period: Period): { label: string; lines: [string, string, string] } {
  if (period === "tudo") return { label: "Tudo", lines: ["Minha", "vida", "em livros"] };
  if (period.length === 4) return { label: period, lines: ["Meu", period, "em livros"] };
  const name = MONTHS[Number(period.slice(5)) - 1]!;
  return { label: capital(name), lines: ["Meu", name, "em livros"] };
}

/** Conta e ordena, do que mais aparece para o que menos aparece. */
function count(names: string[]) {
  const found = new Map<string, { name: string; n: number }>();
  for (const name of names) {
    const key = titleKey(name);
    if (!key) continue;
    const seen = found.get(key) ?? { name, n: 0 };
    seen.n++;
    found.set(key, seen);
  }
  return [...found.values()].sort((a, b) => b.n - a.n);
}

const mainAuthor = (author: string) => author.split(/[,;]| e /)[0]!.trim();

export function summarize(books: RetroBook[]) {
  const authors = count(books.map((b) => mainAuthor(b.author)));
  const genres = count(books.map((b) => b.genre));
  const themes = count(books.flatMap((b) => b.themes));
  const ranked = books.filter((b) => b.score !== null).sort((a, b) => b.score! - a.score!);
  const top = authors[0];
  return {
    books,
    authors: authors.length,
    genres,
    themes,
    ranked,
    /** Só quando é um autor de quem li mais do que de todos os outros. */
    topAuthor:
      top && top.n > 1 && top.n > (authors[1]?.n ?? 0)
        ? { ...top, books: books.filter((b) => titleKey(mainAuthor(b.author)) === titleKey(top.name)) }
        : null,
  };
}
export type Summary = ReturnType<typeof summarize>;

/** Páginas de um livro que nenhum catálogo soube dizer. */
export const USUAL_PAGES = 250;
/** Um livro de 300 páginas tem perto de 2 cm. */
export const thickness = (pages: number) => Math.max(0.5, pages / 150);

const THINGS: [cm: number, name: string][] = [
  [9, "uma caneca"], [15, "uma nota de dinheiro"], [18, "um lápis novo"], [22, "uma bola de futebol"], [30, "uma régua"], [45, "um gato sentado"], [75, "uma mesa"], [100, "uma criança de quatro anos"], [170, "uma pessoa"], [210, "uma porta"], [440, "uma girafa"],
];

/** "quase uma régua", com a coisa mais próxima. Pilha baixa demais não se compara a nada. */
export function likeThing(cm: number) {
  const [size, name] = THINGS.reduce((best, t) => (Math.abs(t[0] - cm) < Math.abs(best[0] - cm) ? t : best));
  if (cm < 7) return null;
  return cm < size * 0.95 ? `quase ${name}` : cm > size * 1.05 ? `mais que ${name}` : `a altura de ${name}`;
}

/** Quantos livros terminei em cada mês do ano, só com as datas certas. */
export function finishedByMonth(books: RetroBook[], year: string) {
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const columns = months.map((month) => books.filter((b) => b.dated.includes(month)));
  return { columns, undated: books.filter((b) => !b.dated.some((m) => m.startsWith(year))).length };
}

/** A maior quantidade de dias seguidos. */
export function longestRun(days: string[]) {
  let [best, run, last] = [0, 0, NaN];
  for (const day of [...new Set(days)].sort()) {
    const at = Date.parse(day) / 86_400_000;
    run = at === last + 1 ? run + 1 : 1;
    last = at;
    best = Math.max(best, run);
  }
  return best;
}

export type Bubble = { name: string; n: number; x: number; y: number; r: number };

/** Junta os círculos em volta do maior, sem encostar, e estica tudo até ocupar a área. */
export function bubbles(items: { name: string; n: number }[], width: number, height: number): Bubble[] {
  const top = items[0]?.n ?? 1;
  const gap = 0.05;
  const placed: Bubble[] = [];
  for (const { name, n } of items) {
    // Nenhum fica menor que pouco mais da metade do maior, para o nome caber.
    const r = Math.max(0.56, Math.sqrt(n / top));
    let spot = { x: 0, y: 0 };
    for (let step = 0; placed.some((p) => Math.hypot(p.x - spot.x, p.y - spot.y) < p.r + r + gap); step++) {
      const [far, turn] = [step * 0.004, step * 0.37];
      // A área é mais alta que larga.
      spot = { x: Math.cos(turn) * far * (width / height), y: Math.sin(turn) * far };
    }
    placed.push({ name, n, ...spot, r });
  }
  const edge = (of: (b: Bubble) => number, pick: (...all: number[]) => number) => pick(...placed.map(of));
  const [left, right] = [edge((b) => b.x - b.r, Math.min), edge((b) => b.x + b.r, Math.max)];
  const [up, down] = [edge((b) => b.y - b.r, Math.min), edge((b) => b.y + b.r, Math.max)];
  const scale = Math.min(width / (right - left), height / (down - up));
  return placed.map((b) => ({ ...b, x: width / 2 + (b.x - (left + right) / 2) * scale, y: height / 2 + (b.y - (up + down) / 2) * scale, r: b.r * scale }));
}
