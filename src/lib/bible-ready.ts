// A leitura do dia nos planos prontos da Bíblia (ready-plans.ts). A conta é refeita todo dia com o que falta.
// Só o servidor usa, por causa do tamanho de bible-verses.ts.
import { BIBLE, bibleBook, type BiblePlan, chapterKey, type ChapterRead, chapterNames } from "./bible";
import { stopsIn, versesIn } from "./bible-verses";
import { nthDay, readingDays } from "./plan-days";
import { chaptersIn, ERAS } from "./bible-timeline";
import { readyPlan, type ReadyId, type RouteId } from "./ready-plans";

/** Um pedaço de capítulo. Sem "end", a leitura para antes do fim dele. */
export type Slice = { book: string; chapter: number; from: number; to: number; end: boolean };
/** Até que versículo de um capítulo a pessoa leu em um dia. */
export type Stop = { book: string; chapter: number; verse: number; day: string };
export type Passage = { track: string; label: string; name: string; slices: Slice[]; done: boolean };

/** O que se lê de uma vez, sem dividir. */
type Unit = { slices: Slice[]; /** A etapa da história. */ label?: string; when?: string; /** O momento dentro da etapa. */ moment?: string };
type Track = {
  id: string;
  label: string;
  units: Unit[];
  /** Divide pelos versículos, em vez de por leituras inteiras. */
  byVerse?: boolean;
  /** Só neste dia da semana. */
  weekday?: number;
  /** Recomeça quando acaba, uma leitura por dia. */
  loops?: boolean;
};

const whole = (book: string, chapter: number): Slice => ({ book, chapter, from: 1, to: versesIn(book, chapter), end: true });

/** "gn 1..3 9-10 11.1-20 36+45": um de cada vez, os dois juntos, um trecho, dois separados na mesma leitura. */
function read(text: string): Unit[] {
  const units: Unit[] = [];
  let book = "";
  for (const word of text.split(" ")) {
    if (/[a-z]/.test(word)) {
      book = word;
      continue;
    }
    const run = word.split("..").map(Number);
    if (run.length === 2) for (let c = run[0]!; c <= run[1]!; c++) units.push({ slices: [whole(book, c)] });
    else if (word.includes("+")) units.push({ slices: word.split("+").map((c) => whole(book, Number(c))) });
    else {
      const [start, stop = start] = word.split("-") as [string, string?];
      const [c1, v1] = start.split(".").map(Number) as [number, number?];
      // "1.1-38" termina no capítulo 1, e "11-12.21", no 12.
      const [c2, v2] = (stop!.includes(".") || v1 === undefined ? stop!.split(".").map(Number) : [c1, Number(stop)]) as [number, number?];
      const slices: Slice[] = [];
      for (let c = c1; c <= c2; c++) {
        const all = whole(book, c);
        const to = c === c2 && v2 ? v2 : all.to;
        slices.push({ ...all, from: c === c1 && v1 ? v1 : 1, to, end: to >= all.to });
      }
      units.push({ slices });
    }
  }
  return units;
}
const books = (...ids: string[]): Unit[] => ids.flatMap((id) => read(`${id} 1..${bibleBook(id)!.chapters}`));
const between = (from: string, to: string) => {
  const ids = BIBLE.map((b) => b.id);
  return books(...ids.slice(ids.indexOf(from), ids.indexOf(to) + 1));
};

// A tabela de 1842, que é de domínio público, na ordem dos dias.
const MCHEYNE = [
  "gn 1..8 9-10 11..34 35-36 37..50 ex 1..10 11-12.21 12.22-51 13..40 lv 1 2-3 4..10 11-12 13..27 nm 1..11 12-13 14..16 17-18 19..36 dt 1..12 13-14 15..26 27-28.19 28.20-68 29..32 33-34 js 1..4 5-6.5 6.6-27 7..11 12-13 14-15 16-17 18-19 20-21 22..24 jz 1..9 10-11.11 11.12-40 12..21 rt 1..2 3-4 1sm 1..4 5-6 7-8 9..20 21-22 23..28 29-30 31 2sm 1..3 4-5 6..7 8-9 10..24 1rs 1..3 4-5 6..22 2rs 1..10 11-12 13..25 1cr 1-2 3-4 5-6 7-8 9-10 11-12 13-14 15..18 19-20 21..23 24-25 26-27 28..29 2cr 1..2 3-4 5-6.11 6.12-42 7..10 11-12 13 14-15 16..18 19-20 21 22-23 24..26 27-28 29..36",
  "mt 1..28 mc 1..16 lc 1.1-38 1.39-80 2..24 joao 1..21 sl 1-2 3-4 5-6 7-8 9..10 11-12 13-14 15-16 17..19 20-21 22 23-24 25 26-27 28-29 30..39 40-41 42-43 44..45 46-47 48..51 52-54 55 56-57 58-59 60-61 62-63 64-65 66-67 68..69 70-71 72..74 75-76 77 78.1-37 78.38-72 79..80 81-82 83-84 85 86-87 88..91 92-93 94 95-96 97-98 99-101 102..107 108-109 110-111 112-113 114-115 116 117-118 119.1-24 119.25-48 119.49-72 119.73-96 119.97-120 119.121-144 119.145-176 120-122 123-125 126-128 129-131 132-134 135-136 137-138 139 140-141 142-143 144..145 146-147 148 149-150 at 1..28 rm 1..16 1co 1..16 2co 1..13 gl 1..6 ef 1..6 fp 1..4 cl 1..4 1ts 1..5 2ts 1..3 1tm 1..6 2tm 1..4 tt 1..3 fm 1 hb 1..13 tg 1..5 1pe 1..5 2pe 1..3 1jo 1..5 2jo 1 3jo 1 jd 1 ap 1..22",
  "ed 1..10 ne 1..13 et 1..8 9-10 jo 1..15 16-17 18..24 25-26 27..42 pv 1..31 ec 1..12 ct 1..8 is 1..2 3-4 5..7 8-9.7 9.8-10.4 10.5-34 11-12 13..16 17-18 19-20 21..66 jr 1..29 30-31 32..35 36+45 37..44 46..52 lm 1..5 ez 1..48 dn 1..12 os 1..2 3-4 5-6 7..14 jl 1..3 am 1..9 ob 1 jn 1..4 mq 1..7 na 1..3 hc 1..3 sf 1..3 ag 1..2 zc 1..11 12-13.1 13.2-9 14 ml 1..4",
  "at 1..28 rm 1..16 1co 1..16 2co 1..13 gl 1..6 ef 1..6 fp 1..4 cl 1..4 1ts 1..5 2ts 1..3 1tm 1..6 2tm 1..4 tt 1..3 fm 1 hb 1..13 tg 1..5 1pe 1..5 2pe 1..3 1jo 1..5 2jo 1 3jo 1 jd 1 ap 1..22 mt 1..28 mc 1..16 sl 1-2 3-4 5-6 7-8 9..10 11-12 13-14 15-16 17..19 20-21 22 23-24 25 26-27 28-29 30..39 40-41 42-43 44..45 46-47 48..51 52-54 55 56-57 58-59 60-61 62-63 64-65 66-67 68..69 70-71 72..74 75-76 77 78.1-37 78.38-72 79..80 81-82 83-84 85..86 87-88 89..91 92-93 94 95-96 97-98 99-101 102..107 108-109 110-111 112-113 114-115 116 117-118 119.1-24 119.25-48 119.49-72 119.73-96 119.97-120 119.121-144 119.145-176 120-122 123-125 126-128 129-131 132-134 135-136 137-138 139 140-141 142..145 146-147 148-150 lc 1.1-38 1.39-80 2..24 joao 1..21",
];

// Seleção nossa: os capítulos que contam cada etapa, com os do Novo Testamento que falam dela.
const REDEMPTION: [string, string][] = [
  ["Criação", "gn 1..2 sl 8 joao 1"],
  ["A queda e a primeira promessa", "gn 3..4 sl 51 rm 5"],
  ["Noé e o dilúvio", "gn 6..9 11 hb 11"],
  ["A promessa a Abraão", "gn 12 15 17 22 rm 4 gl 3"],
  ["Isaque, Jacó e José", "gn 28 32 37 45 50"],
  ["A saída do Egito", "ex 3 12 14 1co 10"],
  ["A Lei e o tabernáculo", "ex 19..20 24 32 34 40 lv 16 hb 9..10"],
  ["O deserto", "nm 14 21 dt 6 18 30 joao 3"],
  ["A terra prometida", "js 1 24 jz 2 rt 4 hb 4"],
  ["Davi e a promessa do Rei", "1sm 8 16..17 2sm 7 sl 2 89 110 lc 1"],
  ["O templo e o reino dividido", "1rs 8 12 18 2rs 17 joao 2 4"],
  ["Os profetas anunciam", "is 6 9 11 40 53 jr 31 ez 36..37 hb 8"],
  ["O exílio", "2rs 25 lm 3 sl 137 dn 3 7"],
  ["A volta para casa", "ed 3 ne 8 ag 2 zc 9 ml 3"],
  ["O Rei chega", "mt 1 lc 2 mt 3..5 lc 4 mc 4 joao 6 10 mt 16..17 lc 15"],
  ["A cruz e a ressurreição", "sl 22 joao 13 17 mt 26..27 lc 24 joao 20 1co 15"],
  ["A igreja e o Espírito", "at 1..2 10 13 15 rm 3 8 2co 5 ef 1..2 1pe 1..2"],
  ["Nova criação", "is 65 1ts 4 2pe 3 ap 5 19 21..22"],
];

const PARTS: Record<RouteId, () => Track[]> = {
  cronologica: () => [
    {
      id: "cronologica",
      label: "",
      units: ERAS.flatMap((e) => e.moments.flatMap((m) => chaptersIn(m).map((c) => ({ slices: [whole(c.book, c.chapter)], label: e.title, when: e.when, moment: m.title })))),
    },
  ],
  inteira: () => [{ id: "inteira", label: "", units: between("gn", "ap") }],
  "365": () => [
    { id: "antigo", label: "Antigo Testamento", byVerse: true, units: [...between("gn", "jo"), ...between("ec", "ml")] },
    { id: "novo", label: "Novo Testamento", byVerse: true, units: between("mt", "ap") },
    { id: "salmos", label: "Salmos", byVerse: true, units: [...books("sl"), ...books("sl")] },
    { id: "proverbios", label: "Provérbios", byVerse: true, units: books("pv") },
  ],
  mcheyne: () => MCHEYNE.map((text, i) => ({ id: `m${i}`, label: i < 2 ? "Em família" : "A sós", units: read(text) })),
  redentivo: () => [{ id: "redentivo", label: "", units: REDEMPTION.flatMap(([label, text]) => read(text).map((u) => ({ ...u, label }))) }],
  generos: () =>
    [
      { label: "Cartas", units: between("rm", "jd") },
      { label: "Lei", units: between("gn", "dt") },
      { label: "História", units: between("js", "et") },
      { label: "Salmos", units: books("sl") },
      { label: "Poesia", units: books("jo", "pv", "ec", "ct") },
      { label: "Profecia", units: [...between("is", "ml"), ...books("ap")] },
      { label: "Evangelhos e Atos", units: between("mt", "at") },
    ].map((t, weekday) => ({ ...t, id: `g${weekday}`, weekday })),
  // A ordem do plano dos Navegadores: cada Evangelho abre uma parte do ano.
  "5x5x5": () => [{ id: "novo", label: "Novo Testamento", units: books(..."mc at hb gl tg mt rm ef fp cl fm lc 1co 2co 1tm 2tm tt 1jo 2jo 3jo 1pe joao 1ts 2ts 2pe jd ap".split(" ")) }],
  horner: () =>
    [
      { label: "Evangelhos", units: between("mt", "joao") },
      { label: "Lei", units: between("gn", "dt") },
      { label: "Cartas de Paulo e Hebreus", units: books("rm", "1co", "2co", "gl", "ef", "fp", "cl", "hb") },
      { label: "Outras cartas e Apocalipse", units: books(..."1ts 2ts 1tm 2tm tt fm tg 1pe 2pe 1jo 2jo 3jo jd ap".split(" ")) },
      { label: "Sabedoria", units: books("jo", "ec", "ct") },
      { label: "Salmos", units: books("sl") },
      { label: "Provérbios", units: books("pv") },
      { label: "História", units: between("js", "et") },
      { label: "Profetas", units: between("is", "ml") },
      { label: "Atos", units: books("at") },
    ].map((t, i) => ({ ...t, id: `h${i}`, loops: true })),
};

const cache = new Map<RouteId, Track[]>();
function tracksOf(id: RouteId) {
  if (!cache.has(id)) cache.set(id, PARTS[id]());
  return cache.get(id)!;
}

/** Os livros que o plano lê, na ordem da Bíblia. */
export function readyBooks(id: ReadyId) {
  const used = new Set(tracksOf(id).flatMap((t) => t.units.flatMap((u) => u.slices.map((s) => s.book))));
  return BIBLE.filter((b) => used.has(b.id)).map((b) => b.id);
}

type Dates = Omit<BiblePlan, "books" | "mixed" | "timeline">;

/** O que cada parte lê no plano inteiro, sem o que a pessoa quer pular. */
function plannedTracks(id: RouteId, plan: Dates, reads: ChapterRead[]) {
  const again = plan.again || Boolean(readyPlan(id)?.loops);
  const before = new Set(again ? [] : reads.filter((r) => r.day === null || r.day < plan.startsOn).map(chapterKey));
  return tracksOf(id).map((track) => {
    const weekdays = track.weekday === undefined ? plan.weekdays : [track.weekday];
    let units = track.units;
    if (track.loops) units = Array.from({ length: readingDays(plan.startsOn, plan.endsOn, weekdays) }, (_, i) => units[i % track.units.length]!);
    if (before.size) units = units.flatMap((u) => (u.slices.every((s) => before.has(chapterKey(s))) ? [] : [{ ...u, slices: u.slices.filter((s) => !before.has(chapterKey(s))) }]));
    return { track, weekdays, units };
  });
}

/** Uma parada do roteiro: um mês, ou uma etapa da história. */
export type RouteStop = { title: string; when?: string; from: string; to: string; reads: { label: string; text: string }[] };

/** O roteiro do plano para quem segue os dias dele, do começo ao fim. */
export function readyRoute(id: RouteId, plan: Dates, reads: ChapterRead[]): RouteStop[] {
  const stops = new Map<string, { title: string; when?: string; from: string; to: string; tracks: Map<string, { label: string; slices: Slice[] }> }>();
  for (const { track, weekdays, units } of plannedTracks(id, plan, reads)) {
    const all = readingDays(plan.startsOn, plan.endsOn, weekdays);
    const rounds = new Map(units.map((u) => [u, u.slices.map(() => 0)]));
    let left = units;
    for (let n = 1; n <= all && left.length; n++) {
      const day = nthDay(plan.startsOn, n, weekdays);
      const share = all - n + 1;
      const target = track.byVerse ? left.reduce((sum, u) => sum + u.slices[0]!.to - u.slices[0]!.from + 1, 0) / share : track.loops ? 1 : Math.ceil(left.length / share);
      const [mine, rest] = track.byVerse ? cut(left, target, rounds) : [left.slice(0, target), left.slice(target)];
      left = rest;
      for (const unit of mine) {
        const key = unit.label ?? day.slice(0, 7);
        const stop = stops.get(key) ?? { title: unit.label ?? "", when: unit.when, from: day, to: day, tracks: new Map() };
        if (day < stop.from) stop.from = day;
        if (day > stop.to) stop.to = day;
        const label = unit.moment ?? track.label;
        const row = stop.tracks.get(label) ?? { label, slices: [] };
        row.slices.push(...unit.slices);
        stop.tracks.set(label, row);
        stops.set(key, stop);
      }
    }
  }
  return [...stops.values()]
    .sort((a, b) => a.from.localeCompare(b.from))
    .map(({ tracks, ...stop }) => ({ ...stop, reads: [...tracks.values()].map((t) => ({ label: t.label, text: chaptersText(t.slices) })) }));
}

/** "João 20 e 21, Salmos 1 a 36", na ordem de leitura. */
function chaptersText(slices: Slice[]) {
  const runs: Slice[][] = [];
  for (const s of slices) {
    const last = runs.at(-1)?.at(-1);
    if (last?.book === s.book && last.chapter <= s.chapter) runs.at(-1)!.push(s);
    else runs.push([s]);
  }
  return runs.map(chapterNames).join(", ");
}

/** A leitura de hoje de um plano pronto. O que passar dela é adiantado. */
export function readyToday(id: ReadyId, plan: Dates, reads: ChapterRead[], stops: Stop[], today: string) {
  const days = new Map<string, string[]>();
  for (const r of reads) if (r.day !== null && r.day >= plan.startsOn) days.set(chapterKey(r), [...(days.get(chapterKey(r)) ?? []), r.day].sort());
  const halves = new Map<string, Stop[]>();
  for (const s of stops) if (s.day >= plan.startsOn) halves.set(chapterKey(s), [...(halves.get(chapterKey(s)) ?? []), s]);
  const from = today > plan.startsOn ? today : plan.startsOn;
  const started = today >= plan.startsOn;

  const planned = plannedTracks(id, plan, reads);

  // O mesmo capítulo pode voltar, até em outra parte do plano. A volta em que ele está segue a ordem dos dias.
  const rounds = new Map<Unit, number[]>();
  const fresh = planned.map((p) => ({ ...p, units: p.units.map((u) => ({ ...u })) }));
  const passed = new Map<string, number>();
  for (const { unit } of fresh.flatMap((p) => p.units.map((unit, i) => ({ unit, at: i / p.units.length }))).sort((a, b) => a.at - b.at))
    rounds.set(
      unit,
      unit.slices.map((s) => {
        const round = passed.get(chapterKey(s)) ?? 0;
        if (s.end) passed.set(chapterKey(s), round + 1);
        return round;
      }),
    );

  /** O versículo em que a pessoa parou, nesta volta do capítulo. */
  const stoppedAt = (s: Slice, round: number, until: (day: string) => boolean) => {
    const full = (days.get(chapterKey(s)) ?? []).filter(until);
    if (full.length > round) return Infinity;
    if (full.length < round) return 0;
    const last = full.at(-1) ?? "";
    return Math.max(0, ...(halves.get(chapterKey(s)) ?? []).filter((x) => until(x.day) && x.day > last).map((x) => x.verse));
  };
  const isRead = (s: Slice, round: number, until: (day: string) => boolean) => stoppedAt(s, round, until) >= (s.end ? Infinity : s.to);
  const past = (day: string) => day < today;
  const ever = (day: string) => day <= today;

  const now: Passage[] = [];
  const extra: Passage[] = [];
  const next: Passage[] = [];
  let [total, done, late, open] = [0, 0, false, false];

  for (const { track, weekdays, units } of fresh) {
    const count = (list: Unit[], until?: (day: string) => boolean) => list.reduce((n, u) => n + u.slices.filter((s, i) => s.end && (!until || isRead(s, rounds.get(u)![i]!, until))).length, 0);
    total += count(units);
    done += count(units, ever);
    let left = units.filter((u) => !u.slices.every((s, i) => isRead(s, rounds.get(u)![i]!, past)));
    const daysLeft = readingDays(from, plan.endsOn, weekdays);
    if (!daysLeft && left.length) late = true;
    const share = daysLeft || readingDays(plan.startsOn, plan.endsOn, weekdays) || 1;
    // Quem divide por versículo recomeça de onde parou.
    if (track.byVerse)
      left = left.map((u) => {
        const slice = { ...u.slices[0]!, from: Math.min(u.slices[0]!.to, (stoppedAt(u.slices[0]!, rounds.get(u)![0]!, past) || 0) + 1) };
        const unit = { ...u, slices: [slice] };
        rounds.set(unit, rounds.get(u)!);
        return unit;
      });
    const target = track.byVerse ? left.reduce((n, u) => n + u.slices[0]!.to - u.slices[0]!.from + 1, 0) / share : track.loops ? 1 : Math.ceil(left.length / share);
    const due = started && readingDays(today, today, weekdays) > 0;
    if (due) open = true;
    for (let i = 0; left.length && i < 20; i++) {
      const [mine, rest] = track.byVerse ? cut(left, target, rounds) : [left.slice(0, target), left.slice(target)];
      left = rest;
      const slices = mine.flatMap((u) => u.slices);
      const passage: Passage = {
        track: track.id,
        label: track.label || [...new Set(mine.map((u) => u.label))].join(" · "),
        name: passageName(slices),
        slices,
        done: started && mine.every((u) => u.slices.every((s, k) => isRead(s, rounds.get(u)![k]!, ever))),
      };
      if (due && i === 0) now.push(passage);
      else if (passage.done) extra.push(passage);
      else next.push(passage);
      if (!passage.done) break;
    }
  }
  return { today: [...now, ...extra], next, total, done, late, started, rest: started && !open };
}

/** Tira do começo o trecho mais perto do tamanho pedido. Prefere parar no fim de um capítulo, e se não der, no de um parágrafo. */
function cut(left: Unit[], target: number, rounds: Map<Unit, number[]>): [Unit[], Unit[]] {
  let best = { score: Infinity, index: 0, verse: 0 };
  let length = 0;
  for (const [index, u] of left.entries()) {
    const s = u.slices[0]!;
    const size = (to: number) => length + to - s.from + 1;
    const paragraphs = stopsIn(s.book, s.chapter).filter((v) => v >= s.from && v < s.to);
    // Em Provérbios quase todo versículo é um assunto.
    const inside = s.book === "pv" ? Array.from({ length: s.to - s.from }, (_, i) => s.from + i) : paragraphs;
    for (const verse of [...inside, s.to]) {
      const score = Math.abs(size(verse) - target) + (verse < s.to ? target * 0.35 : 0);
      if (score < best.score) best = { score, index, verse };
    }
    length = size(s.to);
    if (length >= target) break;
  }
  const last = left[best.index]!;
  const slice = last.slices[0]!;
  if (best.verse === slice.to) return [left.slice(0, best.index + 1), left.slice(best.index + 1)];
  const part = (change: Partial<Slice>): Unit => {
    const unit = { ...last, slices: [{ ...slice, ...change }] };
    rounds.set(unit, rounds.get(last)!);
    return unit;
  };
  return [
    [...left.slice(0, best.index), part({ to: best.verse, end: false })],
    [part({ from: best.verse + 1 }), ...left.slice(best.index + 1)],
  ];
}

/** "Gênesis 1 e 2", "Mateus 1.18 a 2.12", "Lucas 1.57 até o fim" */
export function passageName(slices: Slice[]) {
  const runs: Slice[][] = [];
  for (const s of slices) {
    const last = runs.at(-1)?.at(-1);
    if (last?.book === s.book && last.chapter === s.chapter - 1) runs.at(-1)!.push(s);
    else runs.push([s]);
  }
  return runs
    .map((run) => {
      const [first, last] = [run[0]!, run.at(-1)!];
      if (first.from === 1 && last.end) return chapterNames(run);
      const start = `${bibleBook(first.book)!.name} ${first.chapter}.${first.from}`;
      if (!last.end) return run.length === 1 && first.from === last.to ? start : `${start} ${run.length === 1 ? (last.to === first.from + 1 ? "e " : "a ") : `a ${last.chapter}.`}${last.to}`;
      if (run.length === 1) return first.from === last.to ? start : `${start} até o fim`;
      return `${start} até o fim do ${last.chapter}`;
    })
    .join(", ");
}
