import { addDays } from "./dates";

/** A força do quadradinho, de 0 a 4. Uma página vale um minuto e meio, e um capítulo, quinze. */
export function strength(day: { minutes: number; pages: number; chapters: number; goalMet: boolean } | undefined) {
  if (!day) return 0;
  const read = day.minutes + day.pages * 1.5 + day.chapters * 15;
  return Math.max(day.goalMet ? 3 : 1, read < 15 ? 1 : read < 30 ? 2 : read < 60 ? 3 : 4);
}

/** As 53 semanas até hoje, cada uma começando no domingo. A última para em hoje. */
export function yearWeeks(today: string) {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const start = addDays(today, -weekday - 52 * 7);
  return Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)).filter((day) => day <= today));
}
