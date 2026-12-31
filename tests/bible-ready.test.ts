import { expect, test } from "vitest";
import { BIBLE, chapterKey, type ChapterRead } from "@/lib/bible";
import { type Passage, passageName, readyBooks, readyRoute, readyToday, type Slice, type Stop } from "@/lib/bible-ready";
import { versesIn } from "@/lib/bible-verses";
import { addDays, EVERY_DAY, nthDay } from "@/lib/plan-days";
import { READY, type ReadyId } from "@/lib/ready-plans";

const MAIN = BIBLE.filter((b) => b.part !== "deutero");
const year = { again: true, startsOn: "2027-01-01", endsOn: "2027-12-31", weekdays: EVERY_DAY };

function mark(passages: Passage[], reads: ChapterRead[], stops: Stop[], day: string) {
  for (const s of passages.flatMap((p) => p.slices)) {
    if (s.end) reads.push({ book: s.book, chapter: s.chapter, day });
    else stops.push({ book: s.book, chapter: s.chapter, verse: s.to, day });
  }
}

/** Segue o plano até o fim, pulando alguns dias. Devolve o que saiu em cada dia e quantas vezes cada versículo foi lido. */
function follow(id: ReadyId, plan = year, skips: string[] = []) {
  const [reads, stops]: [ChapterRead[], Stop[]] = [[], []];
  const seen = new Map<string, number>();
  const log = new Map<string, Passage[]>();
  for (let day = plan.startsOn; day <= plan.endsOn; day = addDays(day, 1)) {
    if (skips.includes(day)) continue;
    const { today } = readyToday(id, plan, reads, stops, day);
    log.set(day, today);
    for (const s of today.flatMap((p) => p.slices)) for (let v = s.from; v <= s.to; v++) seen.set(`${chapterKey(s)}.${v}`, (seen.get(`${chapterKey(s)}.${v}`) ?? 0) + 1);
    mark(today, reads, stops, day);
  }
  return { log, seen, end: readyToday(id, plan, reads, stops, addDays(plan.endsOn, 1)) };
}

function expectVerses(seen: Map<string, number>, times: (book: string, part: string) => number) {
  const wrong = MAIN.flatMap((b) =>
    Array.from({ length: b.chapters }, (_, c) => c + 1).flatMap((c) => Array.from({ length: versesIn(b.id, c) }, (_, v) => `${b.id} ${c}.${v + 1}`).filter((key) => (seen.get(key) ?? 0) !== times(b.id, b.part))),
  );
  expect(wrong.slice(0, 5)).toEqual([]);
}
const names = (list: Passage[] | undefined) => list?.map((p) => p.name).join(" | ");

test("Bíblia 365: cada versículo uma vez, e os Salmos duas", () => {
  const { log, seen, end } = follow("365");
  if (process.env.SHOW) console.log([...log].filter((_, i) => i < 8 || (i > 180 && i < 186) || i > 361).map(([d, t]) => `${d} ${names(t)}`).join("\n"));
  expectVerses(seen, (book) => (book === "sl" ? 2 : 1));
  expect(end).toMatchObject({ total: 1189 + 150, done: 1189 + 150, today: [], next: [], late: false });
}, 60_000);

test("M'Cheyne segue a tabela dele, com o Novo e os Salmos duas vezes, mesmo depois de faltar", () => {
  const { log, seen, end } = follow("mcheyne");
  expect(names(log.get("2027-01-01"))).toBe("Gênesis 1 | Mateus 1 | Esdras 1 | Atos 1");
  expect(names(log.get("2027-02-14"))).toBe("Gênesis 47 | Lucas 1.1 a 38 | Jó 13 | 1 Coríntios 1");
  expect(names(log.get("2027-10-10"))).toBe("1 Reis 13 | Filipenses 4 | Ezequiel 43 | Salmos 95 e 96");
  expect(names(log.get("2027-12-31"))).toBe("2 Crônicas 36 | Apocalipse 22 | Malaquias 4 | João 21");
  expectVerses(seen, (book, part) => (part === "novo" || book === "sl" ? 2 : 1));
  expect(end.done).toBe(end.total);
  const missed = follow("mcheyne", year, ["2027-01-05", "2027-03-01", "2027-03-02", "2027-08-26"]);
  expectVerses(missed.seen, (book, part) => (part === "novo" || book === "sl" ? 2 : 1));
  expect(missed.end.done).toBe(missed.end.total);
}, 60_000);

test("um gênero por dia: domingo cartas, sábado Evangelhos, e tudo lido no ano", () => {
  const { log, seen, end } = follow("generos");
  // 1º de janeiro de 2027 é sexta.
  expect(log.get("2027-01-01")!.map((p) => p.label)).toEqual(["Profecia"]);
  expect(log.get("2027-01-03")!.map((p) => p.label)).toEqual(["Cartas"]);
  expectVerses(seen, () => 1);
  expect(end.done).toBe(1189);
}, 60_000);

test("5x5x5 e a história da redenção: uma leitura por dia, até a conta dos planos prontos", () => {
  for (const id of ["5x5x5", "redentivo"] as const) {
    const ready = READY.find((p) => p.id === id)!;
    const weekdays = ready.weekdays ?? EVERY_DAY;
    const plan = { ...year, weekdays, endsOn: nthDay(year.startsOn, ready.days!, weekdays) };
    const { log, end } = follow(id, plan);
    expect(end).toMatchObject({ total: ready.days, done: ready.days });
    expect(Math.max(...[...log.values()].map((t) => t.flatMap((p) => p.slices).length))).toBe(1);
    if (id === "5x5x5") expect([names(log.get("2027-01-01")), log.get("2027-01-02")]).toEqual(["Marcos 1", []]);
    else expect(log.get("2027-01-01")![0]).toMatchObject({ label: "Criação", name: "Gênesis 1" });
  }
  expect(readyBooks("5x5x5")).toHaveLength(27);
}, 60_000);

test("Horner: dez capítulos por dia, e as listas recomeçam", () => {
  const { log, end } = follow("horner");
  expect([...log.values()].every((t) => t.length === 10 && t.every((p) => p.slices.length === 1))).toBe(true);
  expect(names(log.get("2027-01-29"))).toContain("Atos 1");
  expect(names(log.get("2027-02-01"))).toContain("Provérbios 1");
  expect(end).toMatchObject({ total: 3650, done: 3650 });
}, 60_000);

test("a leitura de hoje não muda ao marcar, e a seguinte vira adiantamento", () => {
  for (const { id } of READY) {
    const [reads, stops]: [ChapterRead[], Stop[]] = [[], []];
    const first = readyToday(id, year, reads, stops, "2027-01-01");
    mark(first.today, reads, stops, "2027-01-01");
    const after = readyToday(id, year, reads, stops, "2027-01-01");
    expect(after.today).toEqual(first.today.map((p) => ({ ...p, done: true })));
    expect(after.next.length).toBeGreaterThanOrEqual(first.today.length);
  }
});

test("o que já foi lido fica de fora quando a pessoa quer pular", () => {
  const read: ChapterRead[] = [{ book: "gn", chapter: 1, day: null }];
  expect(names(readyToday("mcheyne", { ...year, again: false }, read, [], "2027-01-01").today)).toMatch(/^Gênesis 2 /);
  expect(names(readyToday("mcheyne", year, read, [], "2027-01-01").today)).toMatch(/^Gênesis 1 /);
});

test("o nome do trecho", () => {
  const s = (book: string, chapter: number, from: number, to: number, end: boolean): Slice => ({ book, chapter, from, to, end });
  expect(passageName([s("gn", 1, 1, 31, true), s("gn", 2, 1, 25, true)])).toBe("Gênesis 1 e 2");
  expect(passageName([s("mt", 1, 18, 25, true), s("mt", 2, 1, 12, false)])).toBe("Mateus 1.18 a 2.12");
  expect(passageName([s("lc", 1, 57, 80, true)])).toBe("Lucas 1.57 até o fim");
  expect(passageName([s("pv", 1, 1, 6, false)])).toBe("Provérbios 1.1 a 6");
  expect(passageName([s("ml", 4, 1, 6, true), s("mt", 1, 1, 17, false)])).toBe("Malaquias 4, Mateus 1.1 a 17");
});

test("o roteiro mostra o mesmo que os dias do plano", () => {
  for (const { id } of READY) {
    const route = readyRoute(id, year, []);
    const { log } = follow(id);
    const planned = (from: string, to: string) => new Set([...log].filter(([d]) => d >= from && d <= to).flatMap(([, t]) => t.flatMap((p) => p.slices.map((s) => s.book))));
    if (id === "redentivo") {
      expect(route).toHaveLength(18);
      expect(route[0]).toMatchObject({ title: "Criação", from: "2027-01-01", reads: [{ text: "Gênesis 1 e 2, Salmos 8, João 1" }] });
      continue;
    }
    for (const stop of route) {
      const text = stop.reads.map((r) => r.text).join(", ");
      const month = stop.from.slice(0, 7);
      for (const book of planned(`${month}-01`, `${month}-31`)) expect(text).toContain(BIBLE.find((b) => b.id === book)!.name);
    }
  }
  expect(readyRoute("mcheyne", year, [])[0]!.reads[0]).toEqual({ label: "Em família", text: "Gênesis 1 a 32, Mateus 1 a 28, Marcos 1 a 3" });
  const eras = readyRoute("cronologica", year, []);
  expect(eras[0]).toMatchObject({ title: "O começo de tudo", from: "2027-01-01", reads: [{ label: "A criação e a queda", text: "Gênesis 1 a 3" }, {}, {}] });
  expect(eras.at(-1)!.to).toBe("2027-12-31");
  const months = readyRoute("inteira", year, []);
  expect([months.length, months.at(-1)!.reads.length]).toEqual([12, 1]);
  expect(months.at(-1)!.reads[0]!.text).toMatch(/Apocalipse 1 a 22$/);
  expect(readyRoute("horner", year, [])[1]!.reads.at(-1)!.text).toBe("Atos 4 a 28, Atos 1 a 3");
  expect(readyRoute("365", { ...year, again: false }, [{ book: "gn", chapter: 1, day: null }], )[0]!.reads[0]!.text).toMatch(/^Gênesis 2 a/);
}, 60_000);
