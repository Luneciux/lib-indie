// Contas com dias sem hora ("2027-01-01").
const DAY = 86_400_000;
const at = (day: string) => Date.parse(`${day}T12:00:00Z`);

export const addDays = (day: string, n: number) => new Date(at(day) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((at(to) - at(from)) / DAY);
export const weekday = (day: string) => new Date(at(day)).getUTCDay();
/** Uma data de verdade: "2027-02-30" não é. */
export const isDay = (day: string) => /^20\d\d-\d\d-\d\d$/.test(day) && !Number.isNaN(at(day)) && addDays(day, 0) === day;

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
/** Os dias escolhidos, em palavras. */
export function daysText(weekdays: number[]) {
  const days = [...weekdays].sort().map((d) => NAMES[d]!);
  if (days.length === 7) return "Todos os dias";
  if (!days.length) return "Nenhum dia escolhido";
  if (days.join() === NAMES.slice(1, 6).join()) return "De segunda a sexta";
  const text = days.length === 1 ? `Só ${days[0]}` : `${days.slice(0, -1).join(", ")} e ${days.at(-1)}`;
  return text[0]!.toUpperCase() + text.slice(1);
}

/** Quantos dias de leitura há entre as duas datas, contando as duas. */
export function readingDays(from: string, to: string, weekdays: number[]) {
  const total = daysBetween(from, to) + 1;
  if (total <= 0) return 0;
  const weeks = Math.floor(total / 7);
  let count = weeks * weekdays.length;
  for (let i = weeks * 7; i < total; i++) if (weekdays.includes(weekday(addDays(from, i)))) count++;
  return count;
}

/** O enésimo dia de leitura a partir de uma data, contando ela. */
export function nthDay(from: string, n: number, weekdays: number[]) {
  const per = weekdays.length || 7;
  const weeks = Math.floor((Math.max(n, 1) - 1) / per);
  let left = Math.max(n, 1) - weeks * per;
  let day = addDays(from, weeks * 7);
  for (;;) {
    if ((weekdays.length ? weekdays : EVERY_DAY).includes(weekday(day)) && --left === 0) return day;
    day = addDays(day, 1);
  }
}

/** Se ainda falta pouco para o ano virar, o plano começa em janeiro. */
export const defaultStart = (today: string) => (today.slice(5, 7) === "12" ? `${Number(today.slice(0, 4)) + 1}-01-01` : today);
/** O fim do ano, ou um ano inteiro para quem começa no segundo semestre. */
export const defaultEnd = (start: string) => (start.slice(5) <= "06-30" ? `${start.slice(0, 4)}-12-31` : addDays(start, 364));
