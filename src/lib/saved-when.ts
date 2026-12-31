import { dayOf, formatShortDay, formatTime, today, addDays } from "./dates";

/** "hoje às 14:32", "ontem às 09:10" ou "em 28 de dez. às 20:00". */
export function savedWhen(at: number) {
  const date = new Date(at);
  const day = dayOf(date);
  const name = day === today() ? "hoje" : day === addDays(today(), -1) ? "ontem" : `em ${formatShortDay(day)}`;
  return `${name} às ${formatTime(date)}`;
}
