// O relógio do modo concentração. Tudo sai da hora de início, e não de um contador:
// o navegador pode parar os timers com a tela apagada e a conta continua certa.

export type Mode = { id: string; label: string; hint: string; /** Minutos lendo. null conta para cima, sem fim. */ focus: number | null; rest: number };
export const MODES: Mode[] = [
  { id: "25", label: "Pomodoro", hint: "25 min lendo, 5 de pausa", focus: 25, rest: 5 },
  { id: "15", label: "Curto", hint: "15 min lendo, 3 de pausa", focus: 15, rest: 3 },
  { id: "50", label: "Longo", hint: "50 min lendo, 10 de pausa", focus: 50, rest: 10 },
  { id: "livre", label: "Livre", hint: "Conta o tempo até você parar", focus: null, rest: 0 },
];
/** Sem fim marcado, para aqui: o aparelho pode ter ficado esquecido. */
export const FREE_CAP = 3 * 3_600_000;

export type Clock = {
  id: string;
  mode: string;
  bookId: string;
  /** Na espera, a pausa acabou e a pessoa ainda não voltou a ler. */
  phase: "foco" | "pausa" | "espera";
  /** Desde quando está correndo. null: parado. */
  since: number | null;
  /** O que já tinha corrido desta fase antes de since. */
  kept: number;
  /** Leitura dos blocos que já acabaram. */
  read: number;
  blocks: number;
};

export const modeOf = (clock: Clock) => MODES.find((m) => m.id === clock.mode) ?? MODES[0]!;
export const startClock = (id: string, mode: string, bookId: string, now: number): Clock => ({ id, mode, bookId, phase: "foco", since: now, kept: 0, read: 0, blocks: 0 });

/** Quanto dura a fase de agora. */
export function limitOf(clock: Clock) {
  const { focus, rest } = modeOf(clock);
  return clock.phase === "foco" ? (focus === null ? FREE_CAP : focus * 60_000) : rest * 60_000;
}

export const elapsed = (clock: Clock, now: number) => Math.min(limitOf(clock), clock.kept + (clock.since === null ? 0 : Math.max(0, now - clock.since)));
/** Todo o tempo de leitura até agora. Pausa não conta. */
export const readSoFar = (clock: Clock, now: number) => clock.read + (clock.phase === "foco" ? elapsed(clock, now) : 0);

/** Passa de fase quando o tempo dela acaba. A leitura só recomeça com um toque: quem largou o celular não soma. */
export function tick(clock: Clock, now: number): Clock {
  if (clock.since === null || elapsed(clock, now) < limitOf(clock)) return clock;
  if (clock.phase === "pausa") return { ...clock, phase: "espera", since: null, kept: 0 };
  const read = clock.read + limitOf(clock);
  if (modeOf(clock).focus === null) return { ...clock, phase: "espera", since: null, kept: 0, read };
  const ended = clock.since + limitOf(clock) - clock.kept;
  return tick({ ...clock, phase: "pausa", since: ended, kept: 0, read, blocks: clock.blocks + 1 }, now);
}

export const pause = (clock: Clock, now: number): Clock => ({ ...clock, kept: elapsed(clock, now), since: null });
export const resume = (clock: Clock, now: number): Clock => ({ ...clock, since: now });
/** Volta a ler, pulando o que falta da pausa. */
export const nextBlock = (clock: Clock, now: number): Clock => ({ ...clock, phase: "foco", since: now, kept: 0 });

export const formatClock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
};

/** Onde a leitura aberta fica guardada neste aparelho. */
export const clockKey = (userId: string) => `foco ${userId}`;
