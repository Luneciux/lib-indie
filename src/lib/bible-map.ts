// O mapa da leitura bíblica de um plano: eras, momentos e os capítulos de cada um. Só o servidor usa.
import { BIBLE, bibleBook, chapterKey, type Chapter, type ChapterRead } from "./bible";
import { STORIES } from "./bible-stories";
import { chaptersIn, ERAS, type Era } from "./bible-timeline";

/** falta; hoje: marcado hoje, dá para desfazer; lido: em outro dia. */
export type MapState = "falta" | "hoje" | "lido";
export type MapChapter = { chapter: number; state: MapState; /** Está na leitura de hoje. */ due: boolean };
/** Capítulos seguidos do mesmo livro. */
export type MapRun = { book: string; name: string; chapters: MapChapter[] };
export type MapMoment = { id: string; title: string; story?: string; doubt?: string; skeptic?: string; runs: MapRun[]; done: number; total: number };
export type MapEra = { id: string; title: string; when?: string; tone: Era["tone"]; moments: MapMoment[]; done: number; total: number };

/** Para quem lê na ordem da Bíblia: os livros agrupados como no índice. */
const SHELVES: [string, Era["tone"], string, string][] = [
  ["A Lei", "sky", "gn", "dt"],
  ["Livros históricos", "leaf", "js", "et"],
  ["Poesia e sabedoria", "yellow", "jo", "ct"],
  ["Profetas maiores", "coral", "is", "dn"],
  ["Profetas menores", "lilac", "os", "ml"],
  ["Evangelhos e Atos", "leaf", "mt", "at"],
  ["Cartas de Paulo", "coral", "rm", "fm"],
  ["Outras cartas e Apocalipse", "sky", "hb", "ap"],
  ["Deuterocanônicos", "pink", "tb", "br"],
];
const place = new Map(BIBLE.map((b, i) => [b.id, i]));

type Draft = { id: string; title: string; when?: string; tone: Era["tone"]; moments: { id: string; title: string; chapters: Chapter[] }[] };
const byTime = (): Draft[] => ERAS.map((e) => ({ ...e, moments: e.moments.map((m) => ({ id: m.id, title: m.title, chapters: chaptersIn(m) })) }));
const byShelf = (): Draft[] =>
  SHELVES.map(([title, tone, from, to]) => ({
    id: from,
    title,
    tone,
    moments: BIBLE.slice(place.get(from)!, place.get(to)! + 1).map((b) => ({ id: b.id, title: b.name, chapters: Array.from({ length: b.chapters }, (_, i) => ({ book: b.id, chapter: i + 1 })) })),
  }));

type Plan = { books: string[]; timeline: boolean; again: boolean; startsOn: string; today: string; due: Chapter[] };

/** O que já estava lido antes do plano aparece como lido, a não ser que a ideia seja reler. */
export function planMap(plan: Plan, reads: ChapterRead[]): MapEra[] {
  const states = new Map<string, MapState>();
  for (const r of reads) {
    if (plan.again && (r.day === null || r.day < plan.startsOn)) continue;
    const key = chapterKey(r);
    if (states.get(key) !== "lido") states.set(key, r.day === plan.today ? "hoje" : "lido");
  }
  const due = new Set(plan.due.map(chapterKey));
  return (plan.timeline ? byTime() : byShelf()).flatMap((era) => {
    const moments = era.moments.flatMap(({ id, title, chapters }): MapMoment[] => {
      const mine = chapters.filter((c) => plan.books.includes(c.book));
      if (!mine.length) return [];
      const runs: MapRun[] = [];
      let done = 0;
      for (const c of mine) {
        const key = chapterKey(c);
        const state = states.get(key) ?? "falta";
        if (state !== "falta") done++;
        const last = runs.at(-1);
        const chapter = { chapter: c.chapter, state, due: due.has(key) };
        if (last?.book === c.book) last.chapters.push(chapter);
        else runs.push({ book: c.book, name: bibleBook(c.book)!.name, chapters: [chapter] });
      }
      return [{ id, title, ...(plan.timeline ? STORIES[id] : {}), runs, done, total: mine.length }];
    });
    if (!moments.length) return [];
    const sum = (of: (m: MapMoment) => number) => moments.reduce((n, m) => n + of(m), 0);
    return [{ id: era.id, title: era.title, when: era.when, tone: era.tone, moments, done: sum((m) => m.done), total: sum((m) => m.total) }];
  });
}
