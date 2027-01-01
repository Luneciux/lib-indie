import { expect, test } from "vitest";
import { planMap } from "@/lib/bible-map";
import { STORIES } from "@/lib/bible-stories";
import { MOMENTS } from "@/lib/bible-timeline";
import { BIBLE, bibleToday, chapterNames, chaptersOf, type BiblePlan } from "@/lib/bible";
import { addDays, daysText, defaultEnd, defaultStart, EVERY_DAY, isDay, nthDay, readingDays } from "@/lib/plan-days";
import { balance, booksEnd, booksFit, booksToday, shuffle, usualPages, type PlanBook } from "@/lib/roadmap";
import { countDays } from "@/lib/plan-progress";

test("a Bíblia tem 66 livros e 1.189 capítulos, mais os deuterocanônicos à parte", () => {
  const sum = (part: string) => BIBLE.filter((b) => b.part === part).reduce((n, b) => n + b.chapters, 0);
  expect(BIBLE.filter((b) => b.part !== "deutero")).toHaveLength(66);
  expect([sum("antigo"), sum("novo")]).toEqual([929, 260]);
  expect(new Set(BIBLE.map((b) => b.id)).size).toBe(73);
});

test("os dias escolhidos, em palavras", () => {
  expect([EVERY_DAY, [1, 2, 3, 4, 5], [0, 6], [5, 1, 3], [2], []].map(daysText)).toEqual(["Todos os dias", "De segunda a sexta", "Domingo e sábado", "Segunda, quarta e sexta", "Só terça", "Nenhum dia escolhido"]);
});

test("dias de leitura contam só os dias da semana escolhidos", () => {
  expect(readingDays("2027-01-01", "2027-12-31", EVERY_DAY)).toBe(365);
  // 1º de janeiro de 2027 é sexta.
  expect(readingDays("2027-01-01", "2027-01-10", [1, 2, 3, 4, 5])).toBe(6);
  expect(readingDays("2027-01-02", "2027-01-01", EVERY_DAY)).toBe(0);
  expect(nthDay("2027-01-01", 1, EVERY_DAY)).toBe("2027-01-01");
  expect(nthDay("2027-01-01", 2, [1, 2, 3, 4, 5])).toBe("2027-01-04");
  expect(nthDay("2027-01-01", 365, EVERY_DAY)).toBe("2027-12-31");
  for (let n = 1; n < 40; n++) expect(readingDays("2027-01-01", nthDay("2027-01-01", n, [0, 3]), [0, 3])).toBe(n);
  expect([isDay("2027-02-28"), isDay("2027-02-30"), isDay("x")]).toEqual([true, false, false]);
  expect([defaultStart("2026-12-29"), defaultStart("2027-03-02"), defaultEnd("2027-01-01")]).toEqual(["2027-01-01", "2027-03-02", "2027-12-31"]);
});

const plan: BiblePlan = { books: ["rt", "ob", "jd"], mixed: false, again: false, startsOn: "2027-01-01", endsOn: "2027-01-03", weekdays: EVERY_DAY };
const read = (book: string, chapter: number, day: string | null) => ({ book, chapter, day });

test("o plano da Bíblia deixa de fora o que já foi lido antes", () => {
  const p = bibleToday(plan, [read("rt", 1, null), read("rt", 2, "2026-12-30")], "2027-01-01");
  expect([p.total, p.done, p.perDay]).toEqual([4, 0, 2]);
  expect(p.today.map((c) => `${c.book}${c.chapter}`)).toEqual(["rt3", "rt4"]);
  expect(bibleToday({ ...plan, again: true }, [read("rt", 1, null)], "2027-01-01").total).toBe(6);
});

test("marcar um capítulo hoje não muda a leitura de hoje, e amanhã a conta é refeita", () => {
  const reads = [read("rt", 1, "2027-01-01")];
  const now = bibleToday(plan, reads, "2027-01-01");
  expect(now.today).toEqual([
    { book: "rt", chapter: 1, done: true },
    { book: "rt", chapter: 2, done: false },
  ]);
  // Ficou um para trás: cinco em dois dias.
  expect(bibleToday(plan, reads, "2027-01-02").perDay).toBe(3);
  expect(bibleToday(plan, reads, "2027-01-09")).toMatchObject({ late: true, perDay: 2 });
  // Adiantou: o de outro livro aparece como feito.
  expect(bibleToday(plan, [...reads, read("jd", 1, "2027-01-01")], "2027-01-01").today).toHaveLength(3);
});

test("antes de começar, em dia de descanso e com mais dias do que capítulos", () => {
  expect(bibleToday(plan, [], "2026-12-29")).toMatchObject({ started: false, perDay: 2, today: [] });
  const calm = { ...plan, endsOn: "2027-12-31", weekdays: [1] };
  expect(bibleToday(calm, [], "2027-01-02")).toMatchObject({ rest: true, today: [], perDay: 1, endsOn: "2027-02-08" });
  expect(bibleToday(plan, [], "2027-01-01").next.length).toBeGreaterThan(0);
});

test("o plano da Bíblia termina no dia certo para quem lê o que ele pede", () => {
  const year: BiblePlan = { books: BIBLE.filter((b) => b.part !== "deutero").map((b) => b.id), mixed: true, again: false, startsOn: "2027-01-01", endsOn: "2027-12-31", weekdays: EVERY_DAY };
  const reads: { book: string; chapter: number; day: string }[] = [];
  let last = "";
  for (let day = "2027-01-01"; day <= "2027-12-31"; day = addDays(day, 1)) {
    const p = bibleToday(year, reads, day);
    expect([3, 4]).toContain(p.perDay);
    for (const c of p.today) reads.push({ book: c.book, chapter: c.chapter, day });
    if (p.today.length) last = day;
  }
  expect([reads.length, last]).toEqual([1189, "2027-12-31"]);
}, 30_000);

test("na ordem dos acontecimentos entra cada capítulo da Bíblia, uma vez só", () => {
  const all = BIBLE.map((b) => b.id);
  const keys = chaptersOf(all, false, true).map((c) => `${c.book} ${c.chapter}`);
  expect(new Set(keys).size).toBe(keys.length);
  expect([...keys].sort()).toEqual(chaptersOf(all).map((c) => `${c.book} ${c.chapter}`).sort());
  const at = (key: string) => keys.indexOf(key);
  for (const [before, after] of [["gn 11", "jo 1"], ["jo 42", "gn 12"], ["1sm 19", "sl 59"], ["2sm 12", "sl 51"], ["sl 51", "1rs 1"], ["2rs 25", "lm 1"], ["ed 6", "et 1"], ["at 18", "1ts 1"], ["1ts 1", "at 28"], ["1rs 1", "1cr 29"], ["1cr 29", "1rs 2"], ["jz 21", "jz 3"], ["jr 1", "2rs 22"], ["is 39", "2rs 18"], ["2rs 18", "2rs 19"], ["jr 39", "ez 33"], ["ez 24", "2rs 25"], ["2rs 25", "ez 25"]]) expect(at(before!)).toBeLessThan(at(after!));
  expect(keys.at(-1)).toBe("ap 22");
});

test("todo momento tem explicação, e na ordem da Bíblia nenhum capítulo fica de fora do mapa", () => {
  expect(MOMENTS.map((m) => m.id).sort()).toEqual(Object.keys(STORIES).sort());
  const all = { books: BIBLE.map((b) => b.id), again: false, startsOn: "2027-01-01", today: "2027-01-01", due: [] };
  for (const timeline of [true, false]) expect(planMap({ ...all, timeline }, []).reduce((n, e) => n + e.total, 0)).toBe(1326);
});

test("o plano cronológico diz o momento, só com os livros escolhidos e sem o que já foi lido", () => {
  const p = bibleToday({ ...plan, books: ["2sm", "sl"], timeline: true }, [{ book: "2sm", chapter: 1, day: null }, { book: "2sm", chapter: 2, day: "2027-01-01" }], "2027-01-01");
  expect(p.today[0]).toMatchObject({ book: "sl", chapter: 90 });
  expect(p.total).toBe(24 + 150 - 1);
  const map = planMap({ books: ["2sm", "sl"], timeline: true, again: false, startsOn: "2027-01-01", today: "2027-01-01", due: p.today }, [{ book: "2sm", chapter: 1, day: null }, { book: "2sm", chapter: 2, day: "2027-01-01" }]);
  const moments = map.flatMap((e) => e.moments);
  expect(moments.find((m) => m.id === "bateseba")!.runs.map((r) => `${r.name} ${r.chapters.map((c) => c.chapter)}`)).toEqual(["2 Samuel 11,12", "Salmos 51,32,6,38"]);
  expect(moments.find((m) => m.id === "hebrom")!.runs[0]!.chapters.map((c) => c.state)).toEqual(["lido", "hoje", "falta", "falta"]);
  expect(map.reduce((n, e) => n + e.total, 0)).toBe(174);
  expect(moments.every((m) => m.story)).toBe(true);
});

test("Antigo e Novo juntos terminam juntos, e cada um na sua ordem", () => {
  const list = chaptersOf(["gn", "mt"], true);
  expect(list).toHaveLength(78);
  expect(list.filter((c) => c.book === "gn").map((c) => c.chapter)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
  expect(list.slice(0, 39).filter((c) => c.book === "mt")).toHaveLength(14);
  expect(chapterNames([read("ex", 2, null), read("gn", 1, null), read("gn", 3, null), read("gn", 2, null), read("gn", 9, null)])).toBe("Gênesis 1 a 3, 9; Êxodo 2");
});

const book = (id: string, pages: number, more: Partial<PlanBook> = {}): PlanBook => ({ id, pages, page: 0, pageOn: null, pageFrom: 0, doneOn: null, open: false, ...more });

test("grandes e pequenos se alternam, e a série fica na ordem", () => {
  const sizes = [900, 800, 100, 120, 150, 130, 700, 90];
  const order = balance(sizes.map((pages, i) => ({ id: String(i), pages })));
  const average = sizes.reduce((a, b) => a + b) / sizes.length;
  let sum = 0;
  order.forEach((b, i) => {
    sum += b.pages;
    expect(Math.abs(sum - average * (i + 1))).toBeLessThan(500);
  });
  const series = balance([
    { id: "3", pages: 300, series: { id: "s", position: 2 } },
    { id: "1", pages: 900, series: { id: "s", position: 0 } },
    { id: "2", pages: 200, series: { id: "s", position: 1 } },
    { id: "x", pages: 300 },
  ]).map((b) => b.id);
  expect(series.filter((id) => id !== "x")).toEqual(["1", "2", "3"]);
  expect(series).toHaveLength(4);
});

test("um livro por semana: 52 no ano, e o maior ganha mais dias", () => {
  expect(booksFit("2027-01-01", "2027-12-31", 4)).toBe(52);
  expect(booksEnd("2027-01-01", 2, 4)).toBe("2027-01-14");
  const p = booksToday({ startsOn: "2027-01-01", endsOn: "2027-01-14", weekdays: EVERY_DAY }, [book("a", 100), book("b", 600)], "2027-01-01");
  expect([p.perDay, p.planned]).toEqual([50, 50]);
  expect(p.schedule.map((s) => [s.book.id, s.startsOn, s.endsOn])).toEqual([
    ["a", "2027-01-01", "2027-01-02"],
    ["b", "2027-01-03", "2027-01-14"],
  ]);
});

test("a meta do dia fica parada enquanto a pessoa anota a página, e passa para o próximo livro", () => {
  const two = { startsOn: "2027-01-01", endsOn: "2027-01-14", weekdays: EVERY_DAY };
  const half = booksToday(two, [book("a", 100, { page: 30, pageOn: "2027-01-01" }), book("b", 600)], "2027-01-01");
  expect(half).toMatchObject({ perDay: 50, readToday: 30 });
  expect(half.portions).toMatchObject([{ from: 0, to: 50, done: false }]);
  // Dia 2, da página 80: faltam 20 deste livro e o resto vem do outro.
  const next = booksToday(two, [book("a", 100, { page: 100, pageOn: "2027-01-02", pageFrom: 80, doneOn: "2027-01-02" }), book("b", 600)], "2027-01-02");
  expect(next.perDay).toBe(48);
  expect(next.portions.map((p) => [p.book.id, p.from, p.to, p.done])).toEqual([
    ["a", 80, 100, true],
    ["b", 0, 28, false],
  ]);
});

test("quem atrasa lê mais por dia, e depois do prazo o ritmo é o combinado", () => {
  const plan = { startsOn: "2027-01-01", endsOn: "2027-01-14", weekdays: EVERY_DAY };
  expect(booksToday(plan, [book("a", 100), book("b", 600)], "2027-01-08").perDay).toBe(100);
  const over = booksToday(plan, [book("a", 100), book("b", 600)], "2027-02-01");
  expect(over).toMatchObject({ late: true, perDay: 50, endsOn: "2027-02-14" });
  expect(booksToday(plan, [book("a", 100, { doneOn: "2027-01-02" })], "2027-01-03")).toMatchObject({ late: false, schedule: [], read: 100 });
  expect([usualPages([null, 100]), usualPages([100, 200, 900, null])]).toEqual([250, 200]);
});

test("embaralhar muda a ordem e mantém a da série", () => {
  const books = ["a", "s1", "b", "s2", "c", "s3"].map((id) => ({ id, pages: 100, series: id[0] === "s" ? { id: "s", position: Number(id[1]) } : null }));
  for (let i = 0; i < 50; i++) {
    const order = shuffle(books).map((b) => b.id);
    expect(order).not.toEqual(books.map((b) => b.id));
    expect([...order].sort()).toEqual(["a", "b", "c", "s1", "s2", "s3"]);
    expect(order.filter((id) => id.startsWith("s"))).toEqual(["s1", "s2", "s3"]);
  }
  expect(shuffle(books.slice(0, 1))).toHaveLength(1);
});

test("dias cumpridos: descanso não conta, hoje só depois de lido", () => {
  // 4 de janeiro de 2027 é segunda.
  const p = { id: "1", name: "P", startsOn: "2027-01-04", createdOn: "2027-01-01", weekdays: [1, 2, 3, 4, 5], today: "2027-01-12", books: null };
  const met = ["2027-01-04", "2027-01-05", "2027-01-07", "2027-01-08", "2027-01-11"];
  const days = countDays(p, new Set(met), false);
  expect(days).toMatchObject({ met: 5, total: 6, streak: 3 });
  expect(days.week.map((d) => d.state)).toEqual(["falhou", "cumprido", "cumprido", "descanso", "descanso", "cumprido", "hoje"]);
  expect(countDays(p, new Set([...met, "2027-01-12"]), false)).toMatchObject({ met: 6, total: 7, streak: 4 });
  // Um plano terminado para de contar no último dia lido.
  expect(countDays({ ...p, today: "2027-02-01" }, new Set(met), true)).toMatchObject({ met: 5, total: 6 });
  expect(countDays({ ...p, startsOn: "2026-12-01", createdOn: "2026-12-30", today: "2027-01-01", books: {} }, new Set(), false)).toMatchObject({ met: 0, total: 0 });
});
