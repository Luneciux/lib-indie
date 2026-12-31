import type { ChapterRead } from "./bible";
import type { Slice, Stop } from "./bible-ready";
import { versesIn } from "./bible-verses";
import type { PlanView } from "./roadmaps";

/** O que ler hoje em um plano, um trecho de cada vez, para o leitor do app. Só o servidor usa. */
export type PlanReading = { id: string; name: string; slices: (Slice & { done: boolean })[] };

export function planReadings(plans: PlanView[], reads: ChapterRead[], stops: Stop[]): PlanReading[] {
  return plans.flatMap((plan) => {
    const { today } = plan;
    const isDone = (s: Slice) =>
      reads.some((r) => r.book === s.book && r.chapter === s.chapter && r.day === today) ||
      (!s.end && stops.some((x) => x.book === s.book && x.chapter === s.chapter && x.day === today && x.verse >= s.to));
    const slices = plan.passages
      ? plan.passages.today.flatMap((p) => p.slices.map((s) => ({ ...s, done: p.done || isDone(s) })))
      : (plan.bible?.today ?? []).map(({ book, chapter, done }) => ({ book, chapter, from: 1, to: versesIn(book, chapter), end: true, done }));
    return slices.length ? [{ id: plan.id, name: plan.name, slices }] : [];
  });
}
