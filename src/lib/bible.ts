// Os livros da Bíblia e as contas do plano de leitura. Não usa banco: vale no servidor e no aparelho.
import { TIMELINE } from "./bible-timeline";
import { nthDay, readingDays } from "./plan-days";

export type BibleBook = { id: string; name: string; chapters: number; part: "antigo" | "novo" | "deutero" };

const of = (part: BibleBook["part"], list: [string, string, number][]): BibleBook[] => list.map(([id, name, chapters]) => ({ id, name, chapters, part }));

export const BIBLE: BibleBook[] = [
  ...of("antigo", [
    ["gn", "Gênesis", 50], ["ex", "Êxodo", 40], ["lv", "Levítico", 27], ["nm", "Números", 36], ["dt", "Deuteronômio", 34],
    ["js", "Josué", 24], ["jz", "Juízes", 21], ["rt", "Rute", 4], ["1sm", "1 Samuel", 31], ["2sm", "2 Samuel", 24],
    ["1rs", "1 Reis", 22], ["2rs", "2 Reis", 25], ["1cr", "1 Crônicas", 29], ["2cr", "2 Crônicas", 36], ["ed", "Esdras", 10],
    ["ne", "Neemias", 13], ["et", "Ester", 10], ["jo", "Jó", 42], ["sl", "Salmos", 150], ["pv", "Provérbios", 31],
    ["ec", "Eclesiastes", 12], ["ct", "Cânticos", 8], ["is", "Isaías", 66], ["jr", "Jeremias", 52], ["lm", "Lamentações", 5],
    ["ez", "Ezequiel", 48], ["dn", "Daniel", 12], ["os", "Oseias", 14], ["jl", "Joel", 3], ["am", "Amós", 9],
    ["ob", "Obadias", 1], ["jn", "Jonas", 4], ["mq", "Miqueias", 7], ["na", "Naum", 3], ["hc", "Habacuque", 3],
    ["sf", "Sofonias", 3], ["ag", "Ageu", 2], ["zc", "Zacarias", 14], ["ml", "Malaquias", 4],
  ]),
  ...of("novo", [
    ["mt", "Mateus", 28], ["mc", "Marcos", 16], ["lc", "Lucas", 24], ["joao", "João", 21], ["at", "Atos", 28],
    ["rm", "Romanos", 16], ["1co", "1 Coríntios", 16], ["2co", "2 Coríntios", 13], ["gl", "Gálatas", 6], ["ef", "Efésios", 6],
    ["fp", "Filipenses", 4], ["cl", "Colossenses", 4], ["1ts", "1 Tessalonicenses", 5], ["2ts", "2 Tessalonicenses", 3], ["1tm", "1 Timóteo", 6],
    ["2tm", "2 Timóteo", 4], ["tt", "Tito", 3], ["fm", "Filemom", 1], ["hb", "Hebreus", 13], ["tg", "Tiago", 5],
    ["1pe", "1 Pedro", 5], ["2pe", "2 Pedro", 3], ["1jo", "1 João", 5], ["2jo", "2 João", 1], ["3jo", "3 João", 1],
    ["jd", "Judas", 1], ["ap", "Apocalipse", 22],
  ]),
  // Só estão nas Bíblias católicas: ficam à parte e não contam no total dos 66.
  ...of("deutero", [
    ["tb", "Tobias", 14], ["jt", "Judite", 16], ["1mc", "1 Macabeus", 16], ["2mc", "2 Macabeus", 15], ["sb", "Sabedoria", 19],
    ["eclo", "Eclesiástico", 51], ["br", "Baruc", 6],
  ]),
];

export const PARTS = [
  { id: "antigo", label: "Antigo Testamento" },
  { id: "novo", label: "Novo Testamento" },
  { id: "deutero", label: "Deuterocanônicos" },
] as const;

/** Os livros agrupados como no índice de uma Bíblia. */
export const SHELVES = (
  [
    ["A Lei", "sky", "gn", "dt"],
    ["Livros históricos", "leaf", "js", "et"],
    ["Poesia e sabedoria", "yellow", "jo", "ct"],
    ["Profetas maiores", "coral", "is", "dn"],
    ["Profetas menores", "lilac", "os", "ml"],
    ["Evangelhos e Atos", "leaf", "mt", "at"],
    ["Cartas de Paulo", "coral", "rm", "fm"],
    ["Outras cartas e Apocalipse", "sky", "hb", "ap"],
    ["Deuterocanônicos", "pink", "tb", "br"],
  ] as const
).map(([title, tone, from, to]) => {
  const at = (id: string) => BIBLE.findIndex((b) => b.id === id);
  return { id: from as string, title, tone, books: BIBLE.slice(at(from), at(to) + 1) };
});

const byId = new Map(BIBLE.map((b) => [b.id, b]));
export const bibleBook = (id: string) => byId.get(id);

export type Chapter = { book: string; chapter: number };
/** Sem dia: a pessoa já tinha lido antes de usar o app. */
export type ChapterRead = Chapter & { day: string | null };
export const chapterKey = (c: Chapter) => `${c.book} ${c.chapter}`;

/** "Gênesis 1 a 3, Êxodo 2" */
export function chapterNames(chapters: Chapter[]): string {
  return BIBLE.flatMap((b) => {
    const mine = [...new Set(chapters.filter((c) => c.book === b.id).map((c) => c.chapter))].sort((x, y) => x - y);
    if (!mine.length) return [];
    const runs: [number, number][] = [];
    for (const n of mine) {
      const last = runs.at(-1);
      if (last && last[1] === n - 1) last[1] = n;
      else runs.push([n, n]);
    }
    return [`${b.name} ${runs.map(([a, z]) => (a === z ? `${a}` : z === a + 1 ? `${a} e ${z}` : `${a} a ${z}`)).join(", ")}`];
  }).join("; ");
}

/** Os capítulos destes livros, na ordem de leitura. */
export function chaptersOf(books: string[], mixed = false, timeline = false): Chapter[] {
  if (timeline) return TIMELINE.filter((c) => books.includes(c.book));
  const all = (picked: BibleBook[]) => picked.flatMap((b) => Array.from({ length: b.chapters }, (_, i) => ({ book: b.id, chapter: i + 1 })));
  const chosen = BIBLE.filter((b) => books.includes(b.id));
  if (!mixed) return all(chosen);
  // Os dois andam na mesma proporção e terminam juntos.
  const [old, recent] = [all(chosen.filter((b) => b.part !== "novo")), all(chosen.filter((b) => b.part === "novo"))];
  const place = (list: Chapter[]) => list.map((c, i) => ({ c, at: (i + 0.5) / list.length }));
  return [...place(old), ...place(recent)].sort((a, b) => a.at - b.at).map((x) => x.c);
}

export type BiblePlan = { books: string[]; mixed: boolean; /** Na ordem dos acontecimentos. */ timeline?: boolean; again: boolean; startsOn: string; endsOn: string; weekdays: number[] };

/** O que ler hoje. A conta é refeita todo dia com o que falta, então atraso e adiantamento se ajustam sozinhos. */
export function bibleToday(plan: BiblePlan, reads: ChapterRead[], today: string) {
  const before = new Set<string>();
  const past = new Set<string>();
  const now = new Set<string>();
  for (const r of reads) (r.day === null || r.day < plan.startsOn ? before : r.day < today ? past : now).add(chapterKey(r));
  // O que já estava lido quando o plano começou não entra nele, a não ser que a ideia seja reler.
  const list = chaptersOf(plan.books, plan.mixed, plan.timeline).filter((c) => plan.again || !before.has(chapterKey(c)));
  const isPast = (c: Chapter) => past.has(chapterKey(c));
  const isNow = (c: Chapter) => now.has(chapterKey(c)) && !isPast(c);
  const left = list.filter((c) => !isPast(c));
  const from = today > plan.startsOn ? today : plan.startsOn;
  const days = readingDays(from, plan.endsOn, plan.weekdays);
  const late = days === 0 && left.some((c) => !isNow(c));
  const perDay = Math.ceil(left.length / (days || readingDays(plan.startsOn, plan.endsOn, plan.weekdays) || 1));
  const started = today >= plan.startsOn;
  const rest = started && readingDays(today, today, plan.weekdays) === 0;
  const due = started && !rest ? left.slice(0, perDay) : [];
  const dueKeys = new Set(due.map(chapterKey));
  const extra = left.filter((c) => isNow(c) && !dueKeys.has(chapterKey(c)));
  return {
    total: list.length,
    done: list.length - left.filter((c) => !isNow(c)).length,
    perDay,
    rest,
    started,
    late,
    /** A leitura de hoje, na ordem, com o que já foi feito. */
    today: [...due, ...extra].map((c) => ({ ...c, done: isNow(c) })),
    /** Para quem quer adiantar. */
    next: left.filter((c) => !dueKeys.has(chapterKey(c)) && !isNow(c)).slice(0, Math.max(perDay, 3)),
    /** Com menos capítulos do que dias, um por dia termina antes do prazo. */
    endsOn: days > left.length && left.length ? nthDay(from, left.length, plan.weekdays) : plan.endsOn,
  };
}

/** Quanto foi lido de cada livro. */
export function bibleProgress(reads: ChapterRead[]) {
  const done = new Map<string, Set<number>>();
  for (const r of reads) done.set(r.book, (done.get(r.book) ?? new Set()).add(r.chapter));
  return new Map(BIBLE.map((b) => [b.id, done.get(b.id)?.size ?? 0]));
}

/** A Bíblia da estante: "Bíblia Sagrada", "Bíblia de Estudo", "A Bíblia". Não "A Bíblia do Churrasco". */
export const isBible = (title: string) =>
  /^(a )?(santa )?biblia($|[ :,-]*( sagrada| santa| de | da mulher| catolica| evangelica| infantil| nvi| nvt| naa| ara| arc| acf| king| thompson| shedd| ave[ -]maria))/.test(
    title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim(),
  );
