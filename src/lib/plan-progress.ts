import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { roadmapDay } from "@/db/schema";
import { today } from "./dates";
import { addDays, weekday } from "./plan-days";
import { getRoadmaps, type PlanView } from "./roadmaps";

// Em quantos dias a pessoa leu tudo o que o plano pediu.

/** Antes deste dia o app não guardava os dias cumpridos. Os capítulos da Bíblia têm data e dá para refazer; as páginas, não. */
const SINCE = "2027-01-01";

/** Se a leitura do dia da view foi feita. null: não havia o que ler. */
export function dayMet(p: PlanView): boolean | null {
  if (p.today < p.startsOn) return null;
  const parts: boolean[] = [];
  if (p.passages) {
    if (p.passages.today.length) parts.push(p.passages.today.every((x) => x.done));
  } else if (p.bible?.today.length) {
    // Quem leu a mesma quantidade em outra parte da Bíblia também cumpriu o dia.
    const due = Math.min(p.bible.perDay, p.bible.today.length);
    if (!p.bible.rest) parts.push(p.bible.today.filter((c) => c.done).length >= due);
  }
  if (p.books?.portions.length) parts.push(p.books.portions.every((x) => x.done) || p.books.readToday >= p.books.perDay);
  return parts.length ? parts.every(Boolean) : null;
}

/** Guarda os planos cumpridos no dia. Com undo, quem desmarcou a leitura perde o dia. */
export async function savePlanDays(db: Db, userId: string, { day = today(), undo = true }: { day?: string; undo?: boolean } = {}) {
  // De um dia que passou, só a Bíblia sabe o que foi lido.
  const plans = (await getRoadmaps(db, userId, day)).filter((p) => day === today() || !p.books);
  const states = plans.map((p) => ({ id: p.id, met: dayMet(p) }));
  const met = states.filter((s) => s.met).map((s) => s.id);
  const lost = states.filter((s) => !s.met).map((s) => s.id);
  if (met.length) await db.insert(roadmapDay).values(met.map((roadmapId) => ({ roadmapId, day }))).onConflictDoNothing();
  if (undo && lost.length) await db.delete(roadmapDay).where(and(eq(roadmapDay.day, day), inArray(roadmapDay.roadmapId, lost)));
}

export type DayState = "cumprido" | "falhou" | "descanso" | "hoje" | "fora";
export type PlanDays = { id: string; name: string; over: boolean; met: number; total: number; streak: number; week: { day: string; state: DayState }[] };

/** A conta de um plano, do dia em que ele começou até hoje. Hoje só entra depois de cumprido. */
export function countDays(p: Pick<PlanView, "id" | "name" | "startsOn" | "createdOn" | "weekdays" | "today"> & { books: unknown }, met: Set<string>, over: boolean): PlanDays {
  const from = [p.startsOn, p.createdOn, ...(p.books ? [SINCE] : [])].sort().at(-1)!;
  const last = over ? ([...met].sort().at(-1) ?? from) : p.today;
  const stateOf = (day: string): DayState => (day < from || day > last ? "fora" : met.has(day) ? "cumprido" : !p.weekdays.includes(weekday(day)) ? "descanso" : day === p.today ? "hoje" : "falhou");
  const states: DayState[] = [];
  for (let day = from; day <= last; day = addDays(day, 1)) states.push(stateOf(day));
  const counted = states.filter((s) => s === "cumprido" || s === "falhou");
  const run = [...counted].reverse().findIndex((s) => s !== "cumprido");
  return {
    id: p.id,
    name: p.name,
    over,
    met: counted.filter((s) => s === "cumprido").length,
    total: counted.length,
    streak: run < 0 ? counted.length : run,
    week: Array.from({ length: 7 }, (_, i) => addDays(p.today, i - 6)).map((day) => ({ day, state: stateOf(day) })),
  };
}

/** Os planos que já começaram, com os dias cumpridos de cada um. */
export async function getPlanDays(db: Db, userId: string, plans: PlanView[], isOver: (p: PlanView) => boolean): Promise<PlanDays[]> {
  const started = plans.filter((p) => p.today >= p.startsOn);
  if (!started.length) return [];
  const rows = await db.select().from(roadmapDay).where(inArray(roadmapDay.roadmapId, started.map((p) => p.id)));
  const met = new Map(started.map((p) => [p.id, new Set(rows.filter((r) => r.roadmapId === p.id).map((r) => r.day))]));
  for (const p of started) if (dayMet(p)) met.get(p.id)!.add(p.today);
  const old = started.filter((p) => !p.books).map((p) => (p.startsOn > p.createdOn ? p.startsOn : p.createdOn)).sort()[0];
  for (let day = old; day && day < SINCE; day = addDays(day, 1)) for (const p of await getRoadmaps(db, userId, day)) if (!p.books && p.createdOn <= day && dayMet(p)) met.get(p.id)?.add(day);
  return started.map((p) => countDays(p, met.get(p.id)!, isOver(p)));
}
