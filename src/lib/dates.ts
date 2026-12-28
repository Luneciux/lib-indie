const timeZone = "America/Sao_Paulo";
const short = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone });

export const formatDate = (date: Date) => short.format(date);

/** Para datas sem hora ("2027-01-10"): meio-dia UTC evita cair no dia anterior. */
export const formatDay = (day: string) => short.format(new Date(`${day}T12:00:00Z`));

export const today = () => new Date().toLocaleDateString("en-CA", { timeZone });

export const isLate = (dueOn: string | null) => dueOn !== null && dueOn < today();

/** "dezembro de 2026" */
export const formatMonth = (date: Date) =>
  date.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone });
