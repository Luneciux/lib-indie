// As contas do plano de livros: quantas páginas por dia, em que ordem e quando cada livro termina. Não usa banco.
import { addDays, nthDay, readingDays } from "./plan-days";

/** Ritmos, em livros a cada quatro semanas. */
export const PACES = [
  { value: 1, label: "1 por mês" },
  { value: 2, label: "1 a cada 2 semanas" },
  { value: 4, label: "1 por semana" },
  { value: 8, label: "2 por semana" },
  { value: 12, label: "3 por semana" },
] as const;

/** O último dia de um plano com esta quantidade de livros. */
export const booksEnd = (startsOn: string, count: number, pace: number) => addDays(startsOn, Math.max(1, Math.round((count * 28) / pace)) - 1);
/** Quantos livros cabem entre as duas datas. */
export const booksFit = (startsOn: string, endsOn: string, pace: number) => Math.max(0, Math.floor(((Date.parse(endsOn) - Date.parse(startsOn)) / 86_400_000 + 1) / (28 / pace)));

const USUAL = 250;
/** Para livros que os catálogos não conhecem: o tamanho do meio entre os outros do plano. */
export function usualPages(known: (number | null)[]) {
  const sizes = known.filter((n) => n !== null).sort((a, b) => a - b);
  return sizes.length < 3 ? USUAL : sizes[Math.floor(sizes.length / 2)]!;
}

type Sized = { id: string; pages: number; /** Livros da mesma série, na ordem dela. */ series?: { id: string; position: number } | null };

/**
 * Alterna grandes e pequenos: a cada livro escolhe o que deixa a soma de páginas mais perto da média.
 * Assim o ritmo de livros por semana se mantém com as mesmas páginas por dia. Uma série nunca sai da ordem dela.
 */
export function balance<T extends Sized>(books: T[]): T[] {
  const left = [...books];
  const average = books.reduce((sum, b) => sum + b.pages, 0) / (books.length || 1);
  const result: T[] = [];
  let sum = 0;
  while (left.length) {
    const ready = left.filter((b) => !b.series || !left.some((o) => o.series?.id === b.series!.id && o.series.position < b.series!.position));
    const target = average * (result.length + 1);
    // Empate: vale a ordem em que a pessoa escolheu.
    const best = ready.reduce((a, b) => (Math.abs(sum + b.pages - target) < Math.abs(sum + a.pages - target) ? b : a));
    result.push(best);
    sum += best.pages;
    left.splice(left.indexOf(best), 1);
  }
  return result;
}

/** Sorteia uma ordem nova. Uma série troca de lugar com os outros, mas continua na ordem dela. */
export function shuffle<T extends Sized>(books: T[], random = Math.random): T[] {
  const draw = () => {
    const list = [...books];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    const bySeries = new Map<string, T[]>();
    for (const b of list) if (b.series) bySeries.set(b.series.id, [...(bySeries.get(b.series.id) ?? []), b]);
    for (const set of bySeries.values()) set.sort((a, b) => a.series!.position - b.series!.position);
    return list.map((b) => (b.series ? bySeries.get(b.series.id)!.shift()! : b));
  };
  let order = draw();
  // Com poucos livros, o sorteio pode cair na mesma ordem.
  for (let i = 0; i < 20 && order.every((b, at) => b === books[at]); i++) order = draw();
  return order;
}

export type PlanBook = {
  id: string;
  pages: number;
  page: number;
  pageOn: string | null;
  pageFrom: number;
  doneOn: string | null;
  /** Já começou, mesmo sem dizer a página. */
  open: boolean;
};
export type BooksPlan = { startsOn: string; endsOn: string; weekdays: number[] };

/** O que ler hoje e quando cada livro deve terminar. Refeito todo dia com o que falta: o prazo fica, e as páginas por dia mudam. */
export function booksToday<T extends PlanBook>(plan: BooksPlan, books: T[], today: string) {
  const { endsOn } = plan;
  const at = (b: T) => (b.doneOn ? b.pages : Math.min(b.page, b.pages));
  /** Onde a pessoa estava quando o dia começou. */
  const base = (b: T) => (b.doneOn && b.doneOn < today ? b.pages : Math.min(b.pageOn === today ? b.pageFrom : b.page, b.pages));
  const done = books.filter((b) => b.doneOn).sort((a, b) => a.doneOn!.localeCompare(b.doneOn!));
  // Os começados vêm antes dos que só estão na fila.
  const started = (b: T) => b.open || b.page > 0;
  const queue = books.filter((b) => !b.doneOn).sort((a, b) => Number(started(b)) - Number(started(a)));

  const from = today > plan.startsOn ? today : plan.startsOn;
  const days = readingDays(from, endsOn, plan.weekdays);
  const total = books.reduce((sum, b) => sum + b.pages, 0);
  const planned = Math.ceil(total / (readingDays(plan.startsOn, endsOn, plan.weekdays) || 1));
  const due = books.reduce((sum, b) => sum + b.pages - base(b), 0);
  const rate = days ? due / days : planned;
  const perDay = Math.ceil(rate);
  const isOn = today >= plan.startsOn;
  const rest = isOn && readingDays(today, today, plan.weekdays) === 0;

  // As páginas de hoje, na ordem. Quem termina um livro continua no seguinte.
  let toGive = isOn && !rest ? perDay : 0;
  const portions = [...done.filter((b) => b.doneOn === today), ...queue].flatMap((book) => {
    const start = base(book);
    const take = Math.min(toGive, book.pages - start);
    toGive -= take;
    return take > 0 ? [{ book, from: start, to: start + take, done: at(book) >= start + take }] : [];
  });

  let ahead = 0;
  const schedule = queue.map((book) => {
    const first = nthDay(from, Math.floor(ahead / (rate || 1) + 1e-9) + 1, plan.weekdays);
    ahead += book.pages - base(book);
    return { book, startsOn: first, endsOn: nthDay(from, Math.max(1, Math.ceil(ahead / (rate || 1) - 1e-9)), plan.weekdays) };
  });
  return {
    endsOn: schedule.at(-1)?.endsOn ?? endsOn,
    total,
    read: books.reduce((sum, b) => sum + at(b), 0),
    readToday: books.reduce((sum, b) => sum + Math.max(0, at(b) - base(b)), 0),
    /** As páginas que faltavam quando o dia começou. */
    due,
    perDay,
    /** O que seria preciso por dia sem atraso nenhum. */
    planned,
    rest,
    started: isOn,
    late: days === 0 && queue.length > 0,
    done,
    schedule,
    portions,
  };
}
