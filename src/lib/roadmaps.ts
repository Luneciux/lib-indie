import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "@/db";
import { bookSet, bookSetItem, reading, roadmap, roadmapBook, user } from "@/db/schema";
import { bibleBook, bibleToday } from "./bible";
import { readyBooks, readyToday } from "./bible-ready";
import { getBibleReads, getBibleStops } from "./bible-reads";
import type { bookInfo } from "./book-info";
import { pagesKey, searchPages, storedPages } from "./book-pages";
import { setDayCheckin } from "./checkins";
import { trailPages } from "./knowledge-trails";
import { cleanCoverUrl, isPhotoCover } from "./covers";
import { today as now } from "./dates";
import { clean, getShelf, UserError } from "./library";
import { addDays, daysBetween, isDay } from "./plan-days";
import { bornFinished, finishBook, forgetFinish } from "./finish";
import { startReading } from "./reading";
import { balance, booksEnd, booksToday, PACES, shuffle, usualPages } from "./roadmap";
import { readyPlan } from "./ready-plans";
import { sameWork } from "./title";

// O plano guarda só as escolhas da pessoa e onde ela parou. Datas e metas saem de roadmap.ts e bible.ts, na hora.

export const MAX_BOOKS = 160;
const MAX_PLANS = 12;
const MAX_PAGES = 9999;
export const LONGEST = 366 * 5;

export type PlanChoice = { title: string; author: string; coverUrl: string | null; bookId: string | null };
export type PlanSettings = {
  name: string;
  startsOn: string;
  weekdays: number[];
  pace: number | null;
  /** O prazo dos livros. Vazio: fica o que já era. */
  booksEndsOn?: string | null;
  bible: string[];
  bibleEndsOn: string | null;
  bibleMixed: boolean;
  bibleTimeline?: boolean;
  /** Um plano pronto (ready-plans.ts). Ele decide os livros e a ordem. */
  bibleReady?: string | null;
  bibleAgain: boolean;
};

const dayOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

function checkLength(from: string, to: string) {
  const length = daysBetween(from, to);
  if (length < 0) throw new UserError("O fim precisa vir depois do começo.");
  if (length > LONGEST) throw new UserError("Escolha um prazo de até cinco anos.");
}

function cleanSettings(input: PlanSettings) {
  const ready = input.bible.length ? readyPlan(input.bibleReady) : undefined;
  if (input.bibleReady && input.bible.length && !ready) throw new UserError("Esse plano não existe.");
  const bible = ready ? readyBooks(ready.id) : [...new Set(input.bible)];
  const weekdays = [...new Set(input.weekdays)].sort();
  if (!isDay(input.startsOn)) throw new UserError("Escolha o dia em que o plano começa.");
  if (!weekdays.length || weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw new UserError("Escolha pelo menos um dia da semana.");
  if (input.pace !== null && !PACES.some((p) => p.value === input.pace)) throw new UserError("Escolha um ritmo.");
  if (bible.some((id) => !bibleBook(id))) throw new UserError("Esse livro da Bíblia não existe.");
  if (input.pace === null && !bible.length) throw new UserError("Escolha livros, a Bíblia ou os dois.");
  if (input.pace !== null && input.booksEndsOn) {
    if (!isDay(input.booksEndsOn)) throw new UserError("Escolha até quando ler os livros.");
    checkLength(input.startsOn, input.booksEndsOn);
  }
  if (bible.length) {
    if (!input.bibleEndsOn || !isDay(input.bibleEndsOn)) throw new UserError("Escolha até quando ler a Bíblia.");
    checkLength(input.startsOn, input.bibleEndsOn);
  }
  return {
    name: clean(input.name, 80) || "Meu plano",
    startsOn: input.startsOn,
    weekdays,
    pace: input.pace,
    bible,
    bibleEndsOn: bible.length ? input.bibleEndsOn : null,
    bibleMixed: input.bibleMixed && !input.bibleTimeline && !ready,
    bibleTimeline: Boolean(input.bibleTimeline) && !ready,
    bibleReady: ready?.id ?? null,
    bibleAgain: input.bibleAgain || Boolean(ready?.loops),
  };
}

/** Só livros da estante de quem pede levam o id. Os outros entram pelo título. */
async function cleanChoices(db: Db, userId: string, choices: PlanChoice[]) {
  const shelf = new Map((await getShelf(db, userId)).map((b) => [b.id, b]));
  return choices.map((c) => {
    const here = c.bookId ? shelf.get(c.bookId) : undefined;
    const title = here?.title ?? clean(c.title, 300);
    if (!title) throw new UserError("O livro precisa de um título.");
    const cover = here ? here.coverUrl : c.coverUrl;
    const author = here?.author ?? clean(c.author, 300);
    const pages = here ? null : trailPages({ title, author });
    return { bookId: here?.id ?? null, title, author, coverUrl: cover && isPhotoCover(cover) ? cover : cleanCoverUrl(cover), ...(pages && { pages, pagesFrom: "cerca" as const, pagesCheckedAt: new Date() }) };
  });
}

const mine = (userId: string, id: string) => and(eq(roadmap.id, id), eq(roadmap.userId, userId));

async function requirePlan(db: Db, userId: string, id: string) {
  const [plan] = /^[0-9a-f-]{36}$/i.test(id) ? await db.select().from(roadmap).where(mine(userId, id)) : [];
  if (!plan) throw new UserError("Plano não encontrado.");
  return plan;
}

async function requireItem(db: Db, userId: string, itemId: string) {
  const [found] = /^[0-9a-f-]{36}$/i.test(itemId)
    ? await db.select({ item: roadmapBook, plan: roadmap }).from(roadmapBook).innerJoin(roadmap, eq(roadmap.id, roadmapBook.roadmapId)).where(and(eq(roadmapBook.id, itemId), eq(roadmap.userId, userId)))
    : [];
  if (!found) throw new UserError("Esse livro não está mais no plano.");
  return found;
}

/** O prazo dos livros, que não muda quando eles entram ou saem. Um plano sem prazo guardado ganha o do ritmo dele. */
async function booksDeadline(db: Db, plan: Row, adding = 0) {
  if (plan.booksEndsOn) return plan.booksEndsOn;
  const count = (await db.select({ id: roadmapBook.id }).from(roadmapBook).where(eq(roadmapBook.roadmapId, plan.id))).length;
  return booksEnd(plan.startsOn, count || adding, plan.pace ?? 4);
}

/** Com keepOrder, os livros ficam na ordem em que vieram, como em uma trilha. */
export async function createRoadmap(db: Db, userId: string, input: PlanSettings, choices: PlanChoice[], keepOrder = false) {
  const values = cleanSettings(input);
  if (values.pace !== null && !choices.length) throw new UserError("Escolha pelo menos um livro.");
  if (choices.length > MAX_BOOKS) throw new UserError(`São no máximo ${MAX_BOOKS} livros por plano.`);
  const books = values.pace === null ? [] : await cleanChoices(db, userId, choices);
  if ((await db.select({ id: roadmap.id }).from(roadmap).where(eq(roadmap.userId, userId))).length >= MAX_PLANS) throw new UserError(`São no máximo ${MAX_PLANS} planos. Apague um que já acabou.`);
  return db.transaction(async (tx) => {
    const [plan] = await tx.insert(roadmap).values({ ...values, booksEndsOn: values.pace === null ? null : input.booksEndsOn || booksEnd(values.startsOn, books.length, values.pace), userId, autoOrder: !keepOrder }).returning({ id: roadmap.id });
    if (books.length) await tx.insert(roadmapBook).values(books.map((b, position) => ({ ...b, roadmapId: plan!.id, position })));
    return plan!.id;
  });
}

export async function updateRoadmap(db: Db, userId: string, id: string, input: PlanSettings) {
  const before = await requirePlan(db, userId, id);
  const values = cleanSettings(input);
  if (before.pace !== null && values.pace === null) throw new UserError("Escolha um ritmo.");
  const booksEndsOn = values.pace === null ? null : input.booksEndsOn || (await booksDeadline(db, before));
  if (booksEndsOn && booksEndsOn < values.startsOn) throw new UserError("O fim precisa vir depois do começo.");
  await db.update(roadmap).set({ ...values, booksEndsOn }).where(mine(userId, id));
}

/** Só adianta: um plano que já começou não muda. */
export async function startRoadmapNow(db: Db, userId: string, id: string) {
  const plan = await requirePlan(db, userId, id);
  if (plan.startsOn > now()) await db.update(roadmap).set({ startsOn: now() }).where(mine(userId, id));
}

export const deleteRoadmap = (db: Db, userId: string, id: string) => db.delete(roadmap).where(mine(userId, id));

export async function addPlanBooks(db: Db, userId: string, id: string, choices: PlanChoice[]) {
  const plan = await requirePlan(db, userId, id);
  const there = await db.select().from(roadmapBook).where(eq(roadmapBook.roadmapId, id));
  const fresh = (await cleanChoices(db, userId, choices)).filter((c) => !there.some((b) => sameWork(b, c)));
  if (there.length + fresh.length > MAX_BOOKS) throw new UserError(`São no máximo ${MAX_BOOKS} livros por plano.`);
  if (!fresh.length) return;
  const booksEndsOn = await booksDeadline(db, plan, fresh.length);
  const last = Math.max(-1, ...there.map((b) => b.position));
  await db.insert(roadmapBook).values(fresh.map((b, i) => ({ ...b, roadmapId: id, position: last + 1 + i })));
  await db.update(roadmap).set({ pace: plan.pace ?? 4, booksEndsOn }).where(eq(roadmap.id, id));
}

export async function removePlanBook(db: Db, userId: string, itemId: string) {
  const { item, plan } = await requireItem(db, userId, itemId);
  await db.update(roadmap).set({ booksEndsOn: await booksDeadline(db, plan) }).where(eq(roadmap.id, plan.id));
  await db.delete(roadmapBook).where(eq(roadmapBook.id, item.id));
}

/** A ordem que a pessoa quer para os que faltam. Daí em diante o app não mexe mais nela. */
export async function orderPlanBooks(db: Db, userId: string, id: string, itemIds: string[]) {
  await requirePlan(db, userId, id);
  const there = await db.select({ id: roadmapBook.id }).from(roadmapBook).where(eq(roadmapBook.roadmapId, id)).orderBy(asc(roadmapBook.position));
  const known = new Set(there.map((b) => b.id));
  const wanted = [...new Set(itemIds)].filter((x) => known.has(x));
  await savePositions(db, [...there.map((b) => b.id).filter((x) => !wanted.includes(x)), ...wanted]);
  await db.update(roadmap).set({ autoOrder: false }).where(eq(roadmap.id, id));
}

async function savePositions(db: Db, ids: string[]) {
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) await tx.update(roadmapBook).set({ position }).where(eq(roadmapBook.id, id));
  });
}

/** Alterna grandes e pequenos entre os que ainda não começaram. */
export async function balancePlan(db: Db, userId: string, id: string) {
  await requirePlan(db, userId, id);
  await db.update(roadmap).set({ autoOrder: true }).where(eq(roadmap.id, id));
  await rebalance(db, userId, id);
}

const rebalance = (db: Db, userId: string, id: string) => reorder(db, userId, id, balance);

/** Embaralha os que ainda não começaram. O app não mexe mais na ordem, até a pessoa pedir para equilibrar. */
export async function shufflePlan(db: Db, userId: string, id: string) {
  await requirePlan(db, userId, id);
  await db.update(roadmap).set({ autoOrder: false }).where(eq(roadmap.id, id));
  await reorder(db, userId, id, shuffle);
}

type Waiting = { id: string; pages: number; series: { id: string; position: number } | null };

/** Muda a ordem dos que ainda não começaram. Os outros ficam na frente. */
async function reorder(db: Db, userId: string, id: string, sort: (books: Waiting[]) => Waiting[]) {
  const [view] = await viewsOf(db, userId, [await requirePlan(db, userId, id)]);
  const waiting = view!.items.filter((b) => !b.doneOn && !b.open && b.page === 0);
  const ids = waiting.flatMap((b) => b.copies);
  const sets = ids.length
    ? await db
        .select({ bookId: bookSetItem.bookId, id: bookSet.id, position: bookSetItem.position })
        .from(bookSetItem)
        .innerJoin(bookSet, eq(bookSet.id, bookSetItem.setId))
        .where(and(inArray(bookSetItem.bookId, ids), inArray(bookSet.kind, ["serie", "box"])))
    : [];
  const order = sort(waiting.map((b) => ({ id: b.id, pages: b.pages, series: sets.find((s) => b.copies.includes(s.bookId)) ?? null })));
  const moving = new Set(waiting.map((b) => b.id));
  await savePositions(db, [...view!.items.filter((b) => !moving.has(b.id)).map((b) => b.id), ...order.map((b) => b.id)]);
}

const pageNumber = (value: number, least: number) => {
  if (!Number.isInteger(value) || value < least || value > MAX_PAGES) throw new UserError("Escreva o número da página.");
  return value;
};

/** A pessoa sabe quantas páginas o livro dela tem. */
export async function setPlanPages(db: Db, userId: string, itemId: string, pages: number) {
  const { item, plan } = await requireItem(db, userId, itemId);
  await db.update(roadmapBook).set({ pages: pageNumber(pages, 1), pagesFrom: "minha" }).where(eq(roadmapBook.id, item.id));
  // Quem confere livro por livro perderia o lugar na lista: a ordem só se refaz quando todos estão conferidos.
  const left = await db.select({ from: roadmapBook.pagesFrom, doneOn: roadmapBook.doneOn }).from(roadmapBook).where(eq(roadmapBook.roadmapId, plan.id));
  if (plan.autoOrder && left.every((b) => b.from === "minha" || b.doneOn)) await rebalance(db, userId, plan.id);
}

const copiesOf = async (db: Db, userId: string, item: { bookId: string | null; title: string; author: string }) =>
  (await getShelf(db, userId)).filter((b) => b.id === item.bookId || sameWork(b, item)).map((b) => b.id);

/** Onde a pessoa parou. A primeira página anotada põe o livro em Estou lendo. */
export async function setPlanPage(db: Db, userId: string, itemId: string, page: number) {
  const { item, plan } = await requireItem(db, userId, itemId);
  pageNumber(page, 0);
  const day = now();
  const copies = await copiesOf(db, userId, item);
  const open = copies.length
    ? await db.select({ startedAt: reading.startedAt }).from(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, copies), isNull(reading.finishedAt)))
    : [];
  // Quem já estava lendo há dias não leu tudo isso hoje: a primeira página é só o ponto de partida.
  // A não ser que ela pare bem na página que o plano pediu para hoje.
  const halfway = item.pageOn === null && open.some((r) => dayOf(r.startedAt) < day) && !(await viewsOf(db, userId, [plan]))[0]!.books?.portions.some((p) => p.book.id === item.id && p.to === page);
  const from = item.pageOn === day ? item.pageFrom : halfway ? page : item.page;
  const pageFrom = Math.min(from, page);
  await db.update(roadmapBook).set({ page, pageOn: day, pageFrom }).where(eq(roadmapBook.id, item.id));
  if (page > 0 && copies.length && !open.length) await startReading(db, userId, item.bookId && copies.includes(item.bookId) ? item.bookId : copies[0]!);
  await tellPages(db, userId, item, copies, page - pageFrom);
}

/** As páginas de hoje entram na sequência, nos pontos e na meta do livro. Vale o exemplar que a pessoa está lendo, que é onde a meta fica. */
async function tellPages(db: Db, userId: string, item: typeof roadmapBook.$inferSelect, copies: string[], pages: number) {
  const [last] = copies.length
    ? await db.select({ bookId: reading.bookId }).from(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, copies))).orderBy(desc(reading.startedAt)).limit(1)
    : [];
  const bookId = last?.bookId ?? copies.find((id) => id === item.bookId) ?? copies[0] ?? null;
  await setDayCheckin(db, userId, { source: `plano:${item.id}`, day: now(), pages, bookId });
}

export async function finishPlanBook(db: Db, userId: string, itemId: string) {
  const { item } = await requireItem(db, userId, itemId);
  const copies = await copiesOf(db, userId, item);
  // Sem página anotada não dá para saber quanto foi lido hoje.
  if (item.page > 0 && item.pages) await tellPages(db, userId, item, copies, item.pages - (item.pageOn === now() ? item.pageFrom : item.page));
  const bookId = item.bookId && copies.includes(item.bookId) ? item.bookId : copies[0];
  if (bookId) await finishBook(db, userId, bookId);
  await db.update(roadmapBook).set({ doneOn: now() }).where(eq(roadmapBook.id, item.id));
  return bookId ?? null;
}

/** Terminou por engano. A leitura que acabou hoje volta a ficar aberta, e a que nasceu pronta some. */
export async function reopenPlanBook(db: Db, userId: string, itemId: string) {
  const { item, plan } = await requireItem(db, userId, itemId);
  const copies = await copiesOf(db, userId, item);
  if (copies.length) {
    const ended = (await db.select().from(reading).where(and(eq(reading.userId, userId), inArray(reading.bookId, copies), isNotNull(reading.finishedAt)))).filter((r) => r.finishedAt! >= plan.createdAt);
    await forgetFinish(db, userId, ended);
    for (const r of ended) {
      if (bornFinished(r)) await db.delete(reading).where(eq(reading.id, r.id));
      else await db.update(reading).set({ finishedAt: null }).where(eq(reading.id, r.id));
    }
  }
  await db.update(roadmapBook).set({ doneOn: null }).where(eq(roadmapBook.id, item.id));
  if (item.doneOn === now()) await tellPages(db, userId, item, copies, item.pageOn === now() ? item.page - item.pageFrom : 0);
}

const PER_RUN = 4;
const DAY = 86_400_000;
/** O livro que nenhum catálogo achou é procurado de novo depois de um dia: algum pode ter estado fora do ar. */
const unsearched = (b: typeof roadmapBook.$inferSelect) => !b.pagesCheckedAt || (b.pages === null && Date.now() - b.pagesCheckedAt.getTime() > DAY);

/** Procura as páginas que faltam, alguns livros por vez, e no fim põe os livros em ordem. */
export async function findPlanPages(db: Db, userId: string, id: string, info?: typeof bookInfo): Promise<{ left: number }> {
  const plan = await requirePlan(db, userId, id);
  const waiting = (await db.select().from(roadmapBook).where(eq(roadmapBook.roadmapId, id))).filter(unsearched);
  if (!waiting.length) return { left: 0 };
  const isbns = new Map((await getShelf(db, userId)).map((b) => [b.id, b.isbn]));
  const works = waiting.map((item) => ({ item, work: { title: item.title, author: item.author, isbn: item.bookId ? isbns.get(item.bookId) : null } }));
  // O que já se sabe entra de uma vez. Só o resto espera os catálogos.
  const known = await storedPages(db, works.map((w) => w.work));
  const missing = works.filter((w) => !known.has(pagesKey(w.work)));
  const asked = missing.slice(0, PER_RUN);
  const found = new Map([...known, ...(await searchPages(db, asked.map((w) => w.work), info))]);
  await Promise.all(
    works
      .filter((w) => !missing.includes(w) || asked.includes(w))
      .map(({ item, work }) => {
        const pages = found.get(pagesKey(work));
        return db
          .update(roadmapBook)
          .set({ pagesCheckedAt: new Date(), ...(pages && item.pagesFrom !== "minha" && { pages: pages.count, pagesFrom: pages.exact ? ("exata" as const) : ("cerca" as const) }) })
          .where(eq(roadmapBook.id, item.id));
      }),
  );
  const left = Math.max(0, missing.length - PER_RUN);
  if (!left && plan.autoOrder) await rebalance(db, userId, id);
  return { left };
}

type Row = typeof roadmap.$inferSelect;

/** Com um dia que já passou, mostra como a Bíblia estava nele. As páginas dos livros são sempre as de agora. */
async function viewsOf(db: Db, userId: string, plans: Row[], today = now()) {
  if (!plans.length) return [];
  const [rows, bible, stops, shelf, readings] = await Promise.all([
    db.select().from(roadmapBook).where(inArray(roadmapBook.roadmapId, plans.map((p) => p.id))).orderBy(asc(roadmapBook.position)),
    plans.some((p) => p.bible.length) ? getBibleReads(db, userId).then((all) => all.filter((r) => r.day === null || r.day <= today)) : [],
    plans.some((p) => p.bibleReady) ? getBibleStops(db, userId).then((all) => all.filter((s) => s.day <= today)) : [],
    getShelf(db, userId),
    db.select().from(reading).where(eq(reading.userId, userId)),
  ]);
  return plans.map((plan) => {
    const own = rows.filter((r) => r.roadmapId === plan.id);
    const usual = usualPages(own.map((b) => b.pages));
    const items = own.map((b) => {
      const copies = shelf.filter((s) => s.id === b.bookId || sameWork(s, b));
      const mine = readings.filter((r) => copies.some((c) => c.id === r.bookId));
      // Terminar pela página do livro também vale, se foi depois que o plano nasceu.
      const ended = mine.filter((r) => r.finishedAt && r.finishedAt >= plan.createdAt).map((r) => dayOf(r.finishedAt!)).sort()[0];
      const here = copies.find((c) => mine.some((r) => r.bookId === c.id && !r.finishedAt)) ?? copies.find((c) => c.id === b.bookId) ?? copies[0];
      return {
        id: b.id,
        title: b.title,
        author: b.author,
        coverUrl: here?.coverUrl ?? copies.find((c) => c.coverUrl)?.coverUrl ?? b.coverUrl,
        bookId: here?.id ?? null,
        copies: copies.map((c) => c.id),
        pages: b.pages ?? usual,
        pagesFrom: b.pagesFrom,
        page: b.page,
        pageOn: b.pageOn,
        pageFrom: b.pageFrom,
        doneOn: b.doneOn ?? ended ?? null,
        open: mine.some((r) => !r.finishedAt),
      };
    });
    const booksEndsOn = plan.pace === null ? null : (plan.booksEndsOn ?? booksEnd(plan.startsOn, items.length, plan.pace));
    const biblePlan = { books: plan.bible, mixed: plan.bibleMixed, timeline: plan.bibleTimeline, again: plan.bibleAgain, startsOn: plan.startsOn, endsOn: plan.bibleEndsOn ?? plan.startsOn, weekdays: plan.weekdays };
    const ready = plan.bible.length ? readyPlan(plan.bibleReady) : undefined;
    const passages = ready ? readyToday(ready.id, biblePlan, bible, stops, today) : null;
    return {
      id: plan.id,
      name: plan.name,
      startsOn: plan.startsOn,
      weekdays: plan.weekdays,
      pace: plan.pace,
      booksEndsOn,
      autoOrder: plan.autoOrder,
      shareCode: plan.shareCode,
      createdOn: dayOf(plan.createdAt),
      bibleBooks: plan.bible,
      bibleEndsOn: plan.bibleEndsOn,
      bibleMixed: plan.bibleMixed,
      bibleTimeline: plan.bibleTimeline,
      bibleReady: ready?.id ?? null,
      bibleAgain: plan.bibleAgain,
      today,
      items,
      /** Livros que ainda vão ser procurados nos catálogos. */
      unchecked: own.filter(unsearched).length,
      books: booksEndsOn && items.length ? booksToday({ startsOn: plan.startsOn, endsOn: booksEndsOn, weekdays: plan.weekdays }, items, today) : null,
      bible: plan.bible.length
        ? {
            ...bibleToday(biblePlan, bible, today),
            // No plano pronto a conta é dele: há capítulos que se leem duas vezes, e outros que ficam de fora.
            ...(passages && { total: passages.total, done: passages.done, late: passages.late, rest: passages.rest, endsOn: biblePlan.endsOn }),
          }
        : null,
      /** Os trechos do dia de um plano pronto, no lugar dos capítulos de hoje. */
      passages,
    };
  });
}

export type PlanView = Awaited<ReturnType<typeof viewsOf>>[number];

export async function getRoadmaps(db: Db, userId: string, day?: string) {
  return viewsOf(db, userId, await db.select().from(roadmap).where(eq(roadmap.userId, userId)).orderBy(asc(roadmap.startsOn), asc(roadmap.createdAt)), day);
}

export async function getRoadmap(db: Db, userId: string, id: string) {
  const plan = await requirePlan(db, userId, id).catch((error) => {
    if (error instanceof UserError) return null;
    throw error;
  });
  return plan ? (await viewsOf(db, userId, [plan]))[0]! : null;
}

/** Se ainda há o que ler no plano. */
export const isOver = (p: PlanView) => (!p.books || !p.books.schedule.length) && (!p.bible || p.bible.done === p.bible.total);

// ---- Compartilhar ----

/** Um link por plano: pedir de novo devolve o mesmo. */
export async function sharePlan(db: Db, userId: string, id: string) {
  const plan = await requirePlan(db, userId, id);
  if (plan.shareCode) return plan.shareCode;
  const shareCode = Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url");
  await db.update(roadmap).set({ shareCode }).where(mine(userId, id));
  return shareCode;
}

export const unsharePlan = (db: Db, userId: string, id: string) => db.update(roadmap).set({ shareCode: null }).where(mine(userId, id));

async function planByCode(db: Db, code: string) {
  const [found] = code ? await db.select({ plan: roadmap, name: user.name, image: user.image }).from(roadmap).innerJoin(user, eq(user.id, roadmap.userId)).where(eq(roadmap.shareCode, code)) : [];
  if (!found) return null;
  const books = await db.select().from(roadmapBook).where(eq(roadmapBook.roadmapId, found.plan.id)).orderBy(asc(roadmapBook.position));
  return { ...found, books };
}

/** O que o link mostra: o que ler e em quanto tempo. Nunca quanto a pessoa já leu, nem de quem são os livros. */
export async function getSharedPlan(db: Db, code: string) {
  const found = await planByCode(db, code);
  if (!found) return null;
  const { plan, books } = found;
  const ends = [plan.pace !== null && (plan.booksEndsOn ?? booksEnd(plan.startsOn, books.length, plan.pace)), plan.bible.length > 0 && plan.bibleEndsOn].filter((d): d is string => Boolean(d)).sort();
  return {
    id: plan.id,
    userId: plan.userId,
    from: found.name.split(" ")[0]!,
    image: found.image,
    name: plan.name,
    weekdays: plan.weekdays,
    days: daysBetween(plan.startsOn, ends.at(-1) ?? plan.startsOn) + 1,
    pace: plan.pace,
    booksEndsOn: null,
    bibleBooks: plan.bible,
    bibleTimeline: plan.bibleTimeline,
    bibleMixed: plan.bibleMixed,
    bibleReady: plan.bibleReady,
    // A foto da capa é da estante de alguém, e aqui entra quem não tem conta.
    items: books.map((b) => ({ id: b.id, title: b.title, author: b.author, pages: b.pages, coverUrl: b.coverUrl && !isPhotoCover(b.coverUrl) ? b.coverUrl : null })),
  };
}

/** Copia o plano de um link, do zero, com a mesma duração. */
export async function copyPlan(db: Db, userId: string, code: string, startsOn: string) {
  const found = await planByCode(db, code);
  if (!found) throw new UserError("Este link não funciona mais.");
  if (!isDay(startsOn)) throw new UserError("Escolha o dia em que o plano começa.");
  const { plan, books } = found;
  if (!books.length && !plan.bible.length) throw new UserError("Este plano está vazio.");
  const moved = (end: string | null) => end && addDays(startsOn, Math.max(0, daysBetween(plan.startsOn, end)));
  const { name, weekdays, bible, bibleMixed, bibleTimeline, bibleReady, bibleAgain } = plan;
  const pace = books.length ? plan.pace : null;
  const id = await createRoadmap(
    db,
    userId,
    { name, startsOn, weekdays, pace, booksEndsOn: pace === null ? null : moved(plan.booksEndsOn), bible, bibleEndsOn: moved(plan.bibleEndsOn), bibleMixed, bibleTimeline, bibleReady, bibleAgain },
    books.map((b) => ({ title: b.title, author: b.author, coverUrl: b.coverUrl && !isPhotoCover(b.coverUrl) ? b.coverUrl : null, bookId: b.bookId })),
    !plan.autoOrder,
  );
  // As páginas vão junto, mas a edição de quem copia pode ser outra.
  for (const [position, b] of books.entries())
    if (b.pages) await db.update(roadmapBook).set({ pages: b.pages, pagesFrom: "cerca", pagesCheckedAt: new Date() }).where(and(eq(roadmapBook.roadmapId, id), eq(roadmapBook.position, position)));
  return { id, bible: bible.length > 0 };
}
