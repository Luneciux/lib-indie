const timeZone = "America/Sao_Paulo";
const short = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone });

export const formatDate = (date: Date) => short.format(date);

/** Para datas sem hora ("2027-01-10"): meio-dia UTC evita cair no dia anterior. */
export const formatDay = (day: string) => short.format(new Date(`${day}T12:00:00Z`));

/** "10 de jan." */
export const formatShortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone });

export const today = () => new Date().toLocaleDateString("en-CA", { timeZone });

/** Em quantos dias um livro emprestado sem data deve voltar, se o dono não escolher outro prazo. */
export const RETURN_DAYS = 14;

/** O dia da devolução, contando do empréstimo. */
export const dueDay = (lentAt: Date, days: number) =>
  new Date(lentAt.getTime() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone });

export const isLate = (dueOn: string | null) => dueOn !== null && dueOn < today();

/** O tempo de um empréstimo: quanto falta, em palavras, e quanto do prazo já passou, de 0 a 1. */
export function loanTime(lentAt: Date, dueOn: string, now = today()) {
  const between = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  const left = between(now, dueOn);
  const start = dayOf(lentAt);
  const total = between(start, dueOn);
  const note =
    left < 0 ? `atrasado ${-left} ${left === -1 ? "dia" : "dias"}`
    : left === 0 ? "volta hoje"
    : left === 1 ? "volta amanhã"
    : left <= 30 ? `volta em ${left} dias`
    : `até ${formatShortDay(dueOn)}`;
  return { note, late: left < 0, spent: total > 0 ? Math.min(1, Math.max(0, between(start, now) / total)) : 1 };
}

/** "dezembro de 2026" */
export const formatMonth = (date: Date) =>
  date.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone });

/** Quando algo volta: "em instantes", "às 14:32" ou "em 29 de dez., às 09:00". */
export function formatReturn(until: Date, now = new Date()) {
  if (until.getTime() - now.getTime() < 90_000) return "em instantes";
  const day = (date: Date) => date.toLocaleDateString("en-CA", { timeZone });
  const hour = `às ${until.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone })}`;
  if (day(until) === day(now)) return hour;
  return `em ${until.toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone })}, ${hour}`;
}

/** Os últimos dias, até hoje, em ordem ("2026-12-28"). */
export const lastDays = (count: number) =>
  Array.from({ length: count }, (_, i) => new Date(Date.now() - (count - 1 - i) * 86_400_000).toLocaleDateString("en-CA", { timeZone }));

/** "hoje, 15:22" ou "3 de dez." */
export function formatSeen(date: Date) {
  if (date.toLocaleDateString("en-CA", { timeZone }) !== today()) return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone });
  return `hoje, ${date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone })}`;
}

/** O dia de São Paulo em que algo aconteceu ("2026-12-28"). */
export const dayOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone });

/** A hora de São Paulo, de 0 a 23. */
export const hourOf = (date: Date) => Number(date.toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone }));

export const addDays = (day: string, count: number) => new Date(Date.parse(`${day}T12:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);

/** "21:04" */
export const formatTime = (date: Date) => date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone });
