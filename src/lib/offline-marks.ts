// "Marcar como lido" sem internet: a marca espera no aparelho e vai para o servidor quando a internet volta.
import type { PlanReading } from "./bible-reader";
import type { Slice } from "./bible-ready";
import { today } from "./dates";

/** Sem trecho, vale o capítulo inteiro. */
export type Mark = { user: string; day: string; on: boolean; book: string; chapter: number; slice?: Slice };

const KEY = "biblia-fila";
/** Avisa o leitor aberto que a fila andou. */
export const SENT = "marcas-enviadas";
const read = (): Mark[] => {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Mark[] | null) ?? [];
  } catch {
    return [];
  }
};
const write = (marks: Mark[]) => localStorage.setItem(KEY, JSON.stringify(marks));

const idOf = (m: Mark) => JSON.stringify([m.user, m.day, m.book, m.chapter, m.slice?.from, m.slice?.to]);

/** Guarda a marca. A última de cada trecho é a que vale. false: não deu para guardar. */
export function keepMark(user: string | null, mark: Omit<Mark, "user" | "day">): boolean {
  if (!user) return false;
  const full: Mark = { ...mark, user, day: today() };
  try {
    write([...read().filter((m) => idOf(m) !== idOf(full)), full]);
    return true;
  } catch {
    return false;
  }
}

export const waitingMarks = (user: string | null) => read().filter((m) => m.user === user);

/** A leitura de hoje, com o que ainda não chegou ao servidor. */
export function withMarks(plans: PlanReading[], readToday: string[], marks: Mark[], day = today()) {
  const mine = marks.filter((m) => m.day === day);
  let chapters = readToday;
  for (const m of mine) {
    if (m.slice) continue;
    const key = `${m.book} ${m.chapter}`;
    chapters = m.on ? [...new Set([...chapters, key])] : chapters.filter((k) => k !== key);
  }
  return {
    readToday: chapters,
    plans: plans.map((p) => ({
      ...p,
      slices: p.slices.map((s) => {
        const mark = mine.findLast((m) => m.book === s.book && m.chapter === s.chapter && (!m.slice || (m.slice.from === s.from && m.slice.to === s.to)));
        return mark ? { ...s, done: mark.on } : s;
      }),
    })),
  };
}

let sending: Promise<boolean> | null = null;
/** Manda a fila. true: chegou algo novo ao servidor. Se falhar, ela espera a próxima vez. */
export function flushMarks(user: string | null) {
  sending ??= send(user).finally(() => (sending = null));
  return sending;
}

async function send(user: string | null) {
  const marks = waitingMarks(user).slice(0, 200);
  if (!user || !marks.length) return false;
  const response = await fetch("/api/leitura-guardada", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user, marks }) }).catch(() => null);
  if (!response?.ok) return false;
  // O que foi marcado enquanto esta remessa ia continua na fila.
  const sent = new Set(marks.map((m) => JSON.stringify(m)));
  write(read().filter((m) => !sent.has(JSON.stringify(m))));
  dispatchEvent(new Event(SENT));
  return true;
}
