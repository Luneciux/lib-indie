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

export function habitsOf(logs: Log[]) {
  const days = [...new Set(logs.map((l) => l.day))].sort();
  const read = new Set(days);
  const byDay = [...Map.groupBy(logs, (l) => l.day).values()];
  const most = (of: (day: Log[]) => number) => Math.max(0, ...byDay.map(of));
  return {
    longest: most((day) => day.reduce((n, l) => n + l.minutes, 0)),
    juggled: most((day) => new Set(day.flatMap((l) => (l.title ? [titleKey(l.title)] : []))).size),
    weekends: days.filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 6 && read.has(addDays(d, 1))).length,
    returns: days.filter((d, i) => i > 0 && days[i - 1]! < addDays(d, -AWAY)).length,
    // Anotado depois, o check-in de ontem não diz a que horas a pessoa leu.
    lunches: logs.filter((l) => dayOf(l.createdAt) === l.day && [11, 12, 13].includes(hourOf(l.createdAt))).length,
    notes: logs.filter((l) => l.noted).length,
    months: new Set(days.map((d) => d.slice(0, 7))).size,
    feasts: new Set(days.map((d) => d.slice(5)).filter((d) => FEASTS.includes(d))).size,
  };
}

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
