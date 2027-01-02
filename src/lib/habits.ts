import { addDays, dayOf, hourOf } from "./dates";
import { titleKey } from "./title";

// Os jeitos de ler que viram badge. Só contas, sem banco.

export type Log = { day: string; minutes: number; pages: number; chapters: number; /** Escrita pela pessoa. */ noted: boolean; title: string | null; createdAt: Date };
type Finished = { title: string; startedAt: Date; finishedAt: Date };

/** Dias em que ler vale a badge Dia de festa. */
export const FEASTS = ["01-01", "04-18", "04-23", "10-29", "12-25", "12-31"];
/** Tantos dias sem ler e a volta conta para a Fênix. */
const AWAY = 7;
/** Do começo ao fim em até tantos dias. */
const FAST_DAYS = 3;

/** Quantas vezes aparece o mais repetido. */
export const mostAlike = (all: (string | number)[]) => Math.max(0, ...[...Map.groupBy(all, (x) => x).values()].map((same) => same.length));

export function habitsOf(logs: Log[]) {
  const days = [...new Set(logs.map((l) => l.day))].sort();
  const read = new Set(days);
  const byDay = [...Map.groupBy(logs, (l) => l.day).values()];
  const most = (of: (day: Log[]) => number) => Math.max(0, ...byDay.map(of));
  const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
  // Anotado depois, o check-in de ontem não diz a que horas a pessoa leu.
  const timed = logs.filter((l) => dayOf(l.createdAt) === l.day).map((l) => ({ day: l.day, hour: hourOf(l.createdAt) }));
  return {
    longest: most((day) => day.reduce((n, l) => n + l.minutes, 0)),
    juggled: most((day) => new Set(day.flatMap((l) => (l.title ? [titleKey(l.title)] : []))).size),
    weekends: days.filter((d) => weekday(d) === 6 && read.has(addDays(d, 1))).length,
    returns: days.filter((d, i) => i > 0 && days[i - 1]! < addDays(d, -AWAY)).length,
    lunches: timed.filter((t) => [11, 12, 13].includes(t.hour)).length,
    afternoons: timed.filter((t) => t.hour >= 14 && t.hour < 18).length,
    sleepless: timed.filter((t) => t.hour >= 1 && t.hour < 4).length,
    nightsIn: timed.filter((t) => t.hour >= 19 && [5, 6].includes(weekday(t.day))).length,
    mondays: days.filter((d) => weekday(d) === 1).length,
    wednesdays: days.filter((d) => weekday(d) === 3).length,
    dawnToDusk: [...Map.groupBy(timed, (t) => t.day).values()].filter((all) => all.some((t) => t.hour >= 4 && t.hour < 8) && all.some((t) => t.hour >= 20)).length,
    sameHour: mostAlike(timed.map((t) => t.hour)),
    bigDays: byDay.filter((day) => day.reduce((n, l) => n + l.pages, 0) >= 100).length,
    oneBookHours: Math.floor(Math.max(0, ...[...Map.groupBy(logs.filter((l) => l.title), (l) => titleKey(l.title!)).values()].map((all) => all.reduce((n, l) => n + l.minutes, 0))) / 60),
    fullWeeks: days.filter((d) => weekday(d) === 1 && [1, 2, 3, 4, 5, 6].every((n) => read.has(addDays(d, n)))).length,
    bestMonth: bestMonthOf(days),
    longSits: logs.filter((l) => l.minutes >= 60).length,
    sips: logs.filter((l) => l.minutes > 0 && l.minutes <= 10).length,
    mostPages: most((day) => day.reduce((n, l) => n + l.pages, 0)),
    mostChapters: most((day) => day.reduce((n, l) => n + l.chapters, 0)),
    notes: logs.filter((l) => l.noted).length,
    months: new Set(days.map((d) => d.slice(0, 7))).size,
    feasts: new Set(days.map((d) => d.slice(5)).filter((d) => FEASTS.includes(d))).size,
  };
}

/** Quanto deu no mês em que mais aconteceu. */
export const bestMonthOf = (days: string[]) => mostAlike(days.map((d) => d.slice(0, 7)));

/** O que os títulos lidos têm em comum. Recebe cada obra uma vez. */
export const titlesOfAll = (titles: string[]) => ({
  letters: new Set(titles.flatMap((t) => titleKey(t).match(/^[a-z]/) ?? [])).size,
  longTitles: titles.filter((t) => t.trim().split(/\s+/).length >= 6).length,
  numbered: titles.filter((t) => /\d/.test(t)).length,
});

/** Livros começados e terminados em poucos dias. Sem check-in com leitura no meio, foi só arrumação da estante. */
export const fastReads = (finished: Finished[], logs: Log[]) =>
  new Set(
    finished
      .map((f) => ({ key: titleKey(f.title), from: dayOf(f.startedAt), to: dayOf(f.finishedAt) }))
      .filter(({ key, from, to }) => to < addDays(from, FAST_DAYS) && logs.some((l) => l.title && titleKey(l.title) === key && l.day >= from && l.day <= to && l.minutes + l.pages + l.chapters > 0))
      .map((f) => f.key),
  ).size;

/** Quantos livros a pessoa leu do autor que mais leu. */
export const sameAuthorMost = (books: { title: string; author: string }[]) =>
  Math.max(0, ...[...Map.groupBy(books.filter((b) => titleKey(b.author)), (b) => titleKey(b.author)).values()].map((all) => new Set(all.map((b) => titleKey(b.title))).size));
