// O texto da NVI, que a YouVersion manda em HTML, virado em linhas para o leitor desenhar. Nada do texto muda nem some.
import type { Place } from "./bible-text";

/** Um pedaço de texto, com o estilo que veio da edição ("nd" é o nome de Deus), ou uma nota. */
export type Piece = { text: string; style?: string } | { note: Piece[] };
/** Sem versículo: título, ou o que vem antes do primeiro. */
export type Part = { verse: number | null; /** O número, quando o versículo começa aqui. */ label?: string; pieces: Piece[] };
/** kind é o tipo da linha na edição: "p" parágrafo, "q1" verso de poesia, "s1" título. */
export type Line = { kind: string; head: boolean; parts: Part[] };
export type NviChapter = { lines: Line[]; copyright: string };

export const BIBLICA = "https://www.biblica.com";

// Os códigos da YouVersion, na ordem dos 66 livros de bible.ts.
const CODES = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
/** O endereço de um capítulo: "JHN.3". */
export function passageId({ book, chapter }: Place, books: { id: string; chapters: number }[]): string | null {
  const at = books.findIndex((b) => b.id === book);
  return at >= 0 && Number.isInteger(chapter) && chapter >= 1 && chapter <= books[at]!.chapters ? `${CODES[at]}.${chapter}` : null;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
const decode = (s: string) =>
  s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex?: string, dec?: string, name?: string) => (name ? (NAMED[name] ?? all) : String.fromCodePoint(hex ? Number.parseInt(hex, 16) : Number(dec))));

const BLOCKS = new Set(["div", "p", "section", "table", "tr", "li", "ul"]);
const EMPTY = new Set(["br", "hr", "img", "wbr"]);

/** O resultado só tem texto e nomes de estilo: nenhum HTML de fora chega à tela. */
export function parseNvi(html: string): Line[] {
  const lines: Line[] = [];
  const open: { tag: string; role: "bloco" | "nota" | "numero" | ""; style: string }[] = [];
  let line: Line | null = null;
  let verse: number | null = null;
  let label: string | undefined;
  let note: Piece[] | null = null;

  const startLine = (classes: string[]) => (line = { kind: classes.find((c) => c !== "yv-h") ?? "p", head: classes.includes("yv-h"), parts: [] });
  const part = () => {
    line ??= startLine([]);
    if (!line.parts.length && !lines.includes(line)) lines.push(line);
    const here = line.head ? null : verse;
    const last = line.parts.at(-1);
    if (last && last.verse === here && label === undefined) return last;
    const next: Part = { verse: here, ...(label !== undefined && !line.head && { label }), pieces: [] };
    if (!line.head) label = undefined;
    line.parts.push(next);
    return next;
  };

  for (const [, close, tag, attrs, text] of html.matchAll(/<(\/?)([a-z][a-z\d]*)([^>]*)>|([^<]+)/gi)) {
    if (text !== undefined) {
      const words = decode(text);
      if (open.some((o) => o.role === "numero")) label = (label ?? "") + words;
      // Espaço entre um bloco e outro não é texto.
      else if (words.trim() || line || note) {
        const style = open.filter((o) => o.style).map((o) => o.style).join(" ");
        (note ?? part().pieces).push({ text: words, ...(style && { style }) });
      }
      continue;
    }
    const name = tag!.toLowerCase();
    if (close) {
      const at = open.findLastIndex((o) => o.tag === name);
      if (at < 0) continue;
      for (const o of open.splice(at)) {
        // Um versículo pode ter só a nota, e a linha continua valendo.
        if (o.role === "bloco") {
          if (label !== undefined && line) part();
          line = null;
        } else if (o.role === "nota") note = null;
      }
      continue;
    }
    const classes = attrs!.match(/\bclass="([^"]*)"/)?.[1]!.split(/\s+/).filter(Boolean) ?? [];
    if (classes.includes("yv-v")) {
      if (label !== undefined) part();
      verse = Number.parseInt(attrs!.match(/\bv="(\d+)/)?.[1] ?? "", 10) || verse;
    }
    if (EMPTY.has(name)) {
      if (line || note) (note ?? part().pieces).push({ text: "\n" });
      continue;
    }
    if (/\/\s*$/.test(attrs!)) continue;
    const role = classes.includes("yv-n") ? "nota" : classes.includes("yv-vlbl") ? "numero" : BLOCKS.has(name) ? "bloco" : "";
    if (role === "bloco") line = classes.length ? startLine(classes) : null;
    if (role === "nota" && !note) {
      const pieces: Piece[] = [];
      part().pieces.push({ note: pieces });
      note = pieces;
    }
    open.push({ tag: name, role, style: role ? "" : classes.filter((c) => c !== "yv-v").join(" ") });
  }
  return lines;
}

/** Só o trecho do plano, com os títulos que abrem algo dentro dele. */
export function sliceLines(lines: Line[], from: number, to: number): Line[] {
  const kept: Line[] = [];
  let heads: Line[] = [];
  for (const line of lines) {
    if (line.head) {
      heads.push(line);
      continue;
    }
    const inside = (p: Part) => (p.verse === null ? from <= 1 : p.verse >= from && p.verse <= to);
    const parts = line.parts.filter(inside);
    if (parts.length) kept.push(...(line.parts[0] === parts[0] ? heads : []), parts.length === line.parts.length ? line : { ...line, parts });
    heads = [];
  }
  return kept;
}

export const versesIn = (lines: Line[]) => [...new Set(lines.flatMap((l) => l.parts.flatMap((p) => p.verse ?? [])))];
/** Todas as letras, com as notas, para conferir que nada se perdeu. */
export const lettersIn = (lines: Line[]) => {
  const of = (pieces: Piece[]): string => pieces.map((p) => ("note" in p ? of(p.note) : p.text)).join("");
  return lines.flatMap((l) => l.parts.map((p) => (p.label ?? "") + of(p.pieces))).join("");
};
