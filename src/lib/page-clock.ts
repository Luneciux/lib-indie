// O cronômetro por página. Como no modo concentração, tudo sai da hora de início:
// o celular pode apagar a tela no meio da página e a conta continua certa.

/** Uma página parada por mais que isso é celular esquecido, e não leitura. */
export const PAGE_CAP = 15 * 60_000;
/** Dois toques seguidos no botão não viram uma página. */
export const PAGE_MIN = 2_000;
export const MAX_LAPS = 200;
/** A partir daqui a média já é confiável. */
export const GOOD_SAMPLE = 3;

export type PageClock = {
  id: string;
  bookId: string;
  /** Quanto durou cada página terminada, em milissegundos. */
  laps: number[];
  /** Desde quando a página de agora está correndo. null: parado. */
  since: number | null;
  /** O que ela já tinha corrido antes de since. */
  kept: number;
};

export const startPages = (id: string, bookId: string, now: number): PageClock => ({ id, bookId, laps: [], since: now, kept: 0 });
export const onPage = (clock: PageClock, now: number) => Math.min(PAGE_CAP, clock.kept + (clock.since === null ? 0 : Math.max(0, now - clock.since)));
/** Passou do limite: a página de agora não vale mais. */
export const forgotten = (clock: PageClock, now: number) => onPage(clock, now) >= PAGE_CAP;

/** Terminou a página, e a próxima já começa a contar. */
export function turnPage(clock: PageClock, now: number): PageClock {
  const time = onPage(clock, now);
  if (clock.since === null || time < PAGE_MIN || time >= PAGE_CAP || clock.laps.length >= MAX_LAPS) return clock;
  return { ...clock, laps: [...clock.laps, time], since: now, kept: 0 };
}
/** Tocou sem querer: a última página volta a contar, com o tempo que passou desde o toque. */
export function undoPage(clock: PageClock, now: number): PageClock {
  const last = clock.laps.at(-1);
  if (last === undefined) return clock;
  return { ...clock, laps: clock.laps.slice(0, -1), kept: last + onPage(clock, now), since: clock.since === null ? null : now };
}
export const holdPage = (clock: PageClock, now: number): PageClock => ({ ...clock, kept: onPage(clock, now), since: null });
export const resumePage = (clock: PageClock, now: number): PageClock => ({ ...clock, since: now });
export const restartPage = (clock: PageClock, now: number): PageClock => ({ ...clock, kept: 0, since: now });

export const totalOf = (laps: number[]) => laps.reduce((n, l) => n + l, 0);

// ---- A conta do livro ----

export type Pace = { seconds: number; pages: number };
export const perPage = (pace: Pace) => pace.seconds / pace.pages;
export const bookSeconds = (pace: Pace, pages: number) => perPage(pace) * pages;

/** "1 min 40 s" */
export function pageTime(seconds: number) {
  const s = Math.max(1, Math.round(seconds));
  const [m, rest] = [Math.floor(s / 60), s % 60];
  return [m > 0 && `${m} min`, rest > 0 && `${rest} s`].filter(Boolean).join(" ");
}

/** "8 h 20 min". É uma estimativa, então arredonda: de 10 em 10 minutos a partir de uma hora, e só horas a partir de dez. */
export function bookTime(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const round = Math.round(minutes / 10) * 10;
  if (round >= 600) return `${Math.round(minutes / 60)} horas`;
  const [h, m] = [Math.floor(round / 60), round % 60];
  return m ? `${h} h ${m} min` : `${h} ${h === 1 ? "hora" : "horas"}`;
}

export type Daily = { unit: "minutos" | "paginas"; perDay: number };
const HALF_HOUR: Daily = { unit: "minutos", perDay: 30 };

/** Em quantos dias o livro acaba, com a meta da pessoa ou com meia hora por dia. */
export function daysText(pace: Pace, pages: number, goal: Daily | null) {
  const { unit, perDay } = goal ?? HALF_HOUR;
  const days = Math.max(1, Math.ceil((unit === "minutos" ? bookSeconds(pace, pages) / 60 : pages) / perDay - 1e-9));
  const rhythm = `${perDay} ${unit === "minutos" ? (perDay === 1 ? "minuto" : "minutos") : perDay === 1 ? "página" : "páginas"} por dia`;
  return `${goal ? `Com a sua meta de ${rhythm}` : `Lendo ${rhythm}`}, ${days === 1 ? "1 dia" : `${days} dias`}`;
}

export const pageClockKey = (userId: string) => `ritmo ${userId}`;
