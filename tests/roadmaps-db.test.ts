import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getBibleReads, getBibleStops, markChapters, markPassage, saveMark, setBibleBooks } from "@/lib/bible-reads";
import { today } from "@/lib/dates";
import { saveGoal } from "@/lib/goals";
import { byHouse } from "@/components/book-chooser";
import * as lib from "@/lib/library";
import { findPages, getCandidates } from "@/lib/plan-candidates";
import { addDays, EVERY_DAY } from "@/lib/plan-days";
import { setWish } from "@/lib/wishes";
import { finishReading, getReadShelf, setRead } from "@/lib/reading";
import * as plans from "@/lib/roadmaps";
import { dayMet, getPlanDays, savePlanDays } from "@/lib/plan-progress";
import { getSetup } from "@/lib/setup";
import { getTaste } from "@/lib/taste";
import { copyFromLink, getOpenPlan, startOpenPlan } from "@/lib/plan-link";
import { TRAILS } from "@/lib/knowledge-trails";

let db: Db;
const base = (): plans.PlanSettings => ({ name: "2027", startsOn: today(), weekdays: EVERY_DAY, pace: null, bible: [], bibleEndsOn: null, bibleMixed: false, bibleAgain: false });
const outside = (title: string) => ({ title, author: "", coverUrl: null, bookId: null });

beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  for (const who of ["ana", "bia"]) await lib.setMyHouse(db, who, "", { name: `Casa de ${who}`, address: "" });
});

test("marcar capítulos: hoje, antes e desfazer", async () => {
  await markChapters(db, "ana", "rt", [1, 2], "antes");
  await markChapters(db, "ana", "rt", [2, 3], "hoje");
  await markChapters(db, "ana", "rt", [3], "hoje");
  await markChapters(db, "ana", "rt", [3], "antes");
  expect(await getBibleReads(db, "ana")).toHaveLength(4);
  // Desfazer tira só o de hoje.
  await markChapters(db, "ana", "rt", [2, 3], "desfazer");
  expect((await getBibleReads(db, "ana")).map((r) => [r.chapter, r.day])).toEqual([[1, null], [2, null]]);
  await setBibleBooks(db, "ana", ["rt", "ob"], []);
  expect(await getBibleReads(db, "ana")).toHaveLength(5);
  await setBibleBooks(db, "ana", [], ["rt"]);
  expect(await getBibleReads(db, "ana")).toHaveLength(1);
  await expect(markChapters(db, "ana", "rt", [5], "hoje")).rejects.toThrow("não existe");
  expect(await getBibleReads(db, "bia")).toEqual([]);
});

test("o que foi lido sem internet entra no dia em que a pessoa leu", async () => {
  const yesterday = addDays(today(), -1);
  await saveMark(db, "ana", { day: yesterday, on: true, book: "rt", chapter: 1 });
  await saveMark(db, "ana", { day: yesterday, on: true, book: "rt", chapter: 1 });
  await saveMark(db, "ana", { day: yesterday, on: true, book: "sl", chapter: 119, slice: { book: "sl", chapter: 119, from: 1, to: 88, end: false } });
  expect(await getBibleReads(db, "ana")).toEqual([{ book: "rt", chapter: 1, day: yesterday }]);
  expect(await getBibleStops(db, "ana")).toEqual([{ book: "sl", chapter: 119, verse: 88, day: yesterday }]);
  const checkins = await db.select().from(schema.checkin);
  expect(checkins.map((c) => [c.day, c.chapters])).toEqual([[yesterday, 1]]);
  for (const day of [addDays(today(), 1), addDays(today(), -90), "ontem"]) await expect(saveMark(db, "ana", { day, on: true, book: "rt", chapter: 2 })).rejects.toThrow("Dia inválido");
});

test("plano só com o que falta da Bíblia", async () => {
  await setBibleBooks(db, "ana", ["rt"], []);
  const id = await plans.createRoadmap(db, "ana", { ...base(), bible: ["rt", "jn"], bibleEndsOn: addDays(today(), 1) }, []);
  const view = (await plans.getRoadmap(db, "ana", id))!;
  expect(view.bible).toMatchObject({ total: 4, perDay: 2 });
  expect(view.books).toBeNull();
  for (const c of view.bible!.today) await markChapters(db, "ana", c.book, [c.chapter], "hoje");
  expect((await plans.getRoadmap(db, "ana", id))!.bible).toMatchObject({ done: 2, perDay: 2 });
  expect(await plans.getRoadmap(db, "bia", id)).toBeNull();
  await expect(plans.updateRoadmap(db, "bia", id, base())).rejects.toThrow("não encontrado");
  await plans.deleteRoadmap(db, "bia", id);
  expect(await plans.getRoadmaps(db, "ana")).toHaveLength(1);
});

test("plano de livros: páginas, ordem, página de hoje e fim", async () => {
  const [a, b] = await lib.addBooks(db, "ana", [{ title: "Grande" }, { title: "Pequeno" }]);
  const pick = (x: { id: string }) => ({ title: "", author: "", coverUrl: null, bookId: x.id });
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, [pick(a!), pick(b!), outside("Médio"), outside("Sumido")]);
  const sizes: Record<string, number> = { Grande: 900, Pequeno: 100, Médio: 300 };
  const info = (async (x: { title: string }) => ({ pages: sizes[x.title] ? { count: sizes[x.title]!, exact: true } : null })) as unknown as Parameters<typeof plans.findPlanPages>[3];
  expect(await plans.findPlanPages(db, "ana", id, info)).toEqual({ left: 0 });
  const view = async () => (await plans.getRoadmap(db, "ana", id))!;
  let v = await view();
  expect(v.items.map((i) => [i.title, i.pages, i.pagesFrom])).toContainEqual(["Sumido", 300, null]);
  expect(v.items.at(-1)!.title).not.toBe("Grande");
  const item = async (title: string) => (await view()).items.find((i) => i.title === title)!;

  await plans.orderPlanBooks(db, "ana", id, [(await item("Pequeno")).id, (await item("Médio")).id, (await item("Grande")).id, (await item("Sumido")).id]);
  v = await view();
  expect([v.autoOrder, v.items.map((i) => i.title)]).toEqual([false, ["Pequeno", "Médio", "Grande", "Sumido"]]);

  // Anotar a página põe em Estou lendo, e passa o livro para a frente.
  await plans.setPlanPage(db, "ana", (await item("Grande")).id, 40);
  v = await view();
  expect(v.books).toMatchObject({ readToday: 40 });
  expect(v.books!.schedule[0]!.book.title).toBe("Grande");
  expect((await getReadShelf(db, "ana")).find((x) => x.title === "Grande")!.reading).toBe(true);

  // Terminar pela página do livro também conta no plano.
  await finishReading(db, "ana", a!.id);
  expect((await item("Grande")).doneOn).toBe(today());
  await plans.reopenPlanBook(db, "ana", (await item("Grande")).id);
  expect(await item("Grande")).toMatchObject({ doneOn: null, open: true });
  await plans.finishPlanBook(db, "ana", (await item("Pequeno")).id);
  expect((await getReadShelf(db, "ana")).find((x) => x.title === "Pequeno")!.read).toBe(true);
  await plans.finishPlanBook(db, "ana", (await item("Médio")).id);
  expect((await view()).books!.done).toHaveLength(2);

  await plans.addPlanBooks(db, "ana", id, [outside("médio"), outside("Outro")]);
  expect((await view()).items).toHaveLength(5);
  await expect(plans.removePlanBook(db, "bia", (await item("Outro")).id)).rejects.toThrow("não está mais");
  await expect(plans.setPlanPage(db, "ana", (await item("Outro")).id, NaN)).rejects.toThrow("número");
});

test("a data do plano fica parada, e pôr, tirar ou ler muda só as páginas por dia", async () => {
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, ["A", "B", "C", "D"].map(outside));
  const view = async () => (await plans.getRoadmap(db, "ana", id))!;
  for (const i of (await view()).items) await plans.setPlanPages(db, "ana", i.id, 280);
  const end = addDays(today(), 27);
  const now = async () => [(await view()).booksEndsOn, (await view()).books!.perDay];
  const item = async (title: string) => (await view()).items.find((i) => i.title === title)!.id;
  expect(await now()).toEqual([end, 40]);
  await plans.addPlanBooks(db, "ana", id, [outside("E")]);
  await plans.setPlanPages(db, "ana", await item("E"), 280);
  expect(await now()).toEqual([end, 50]);
  await plans.removePlanBook(db, "ana", await item("E"));
  await plans.removePlanBook(db, "ana", await item("D"));
  expect(await now()).toEqual([end, 30]);
  // Terminou um: caem as páginas dos outros. Tirar o terminado não pesa neles.
  await db.update(schema.roadmapBook).set({ doneOn: addDays(today(), -1) }).where(eq(schema.roadmapBook.id, await item("A")));
  expect(await now()).toEqual([end, 20]);
  await plans.removePlanBook(db, "ana", await item("A"));
  expect(await now()).toEqual([end, 20]);
  // Mudar o nome não mexe no prazo. Mudar a data, sim.
  await plans.updateRoadmap(db, "ana", id, { ...base(), name: "Outro", pace: 4 });
  expect(await now()).toEqual([end, 20]);
  await plans.updateRoadmap(db, "ana", id, { ...base(), pace: 4, booksEndsOn: addDays(today(), 55) });
  expect(await now()).toEqual([addDays(today(), 55), 10]);
  await expect(plans.updateRoadmap(db, "ana", id, { ...base(), pace: 4, booksEndsOn: addDays(today(), -1) })).rejects.toThrow("depois do começo");
  // Um plano criado antes de o prazo ser guardado para na data que tinha.
  await db.update(schema.roadmap).set({ booksEndsOn: null });
  await plans.addPlanBooks(db, "ana", id, [outside("F")]);
  expect((await view()).booksEndsOn).toBe(addDays(today(), 13));
});

test("conferir as páginas marca cada livro e só refaz a ordem no fim", async () => {
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, ["A", "B", "C"].map(outside));
  const items = async () => (await plans.getRoadmap(db, "ana", id))!.items;
  const first = await items();
  const sizes = [900, 100, 200];
  for (const [i, book] of first.entries()) {
    expect((await items()).map((b) => b.title)).toEqual(["A", "B", "C"]);
    await plans.setPlanPages(db, "ana", book.id, sizes[i]!);
    expect((await items()).filter((b) => b.pagesFrom === "minha")).toHaveLength(i + 1);
  }
  expect((await items()).map((b) => b.title)).not.toEqual(["A", "B", "C"]);
});

test("o que foi lido antes do plano não conta, e o livro de outra casa entra só pelo título", async () => {
  const [a] = await lib.addBooks(db, "ana", [{ title: "Antigo" }]);
  await setRead(db, "ana", [a!.id], []);
  await new Promise((r) => setTimeout(r, 5));
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, [{ ...outside("x"), bookId: a!.id }]);
  expect((await plans.getRoadmap(db, "ana", id))!.items[0]!.doneOn).toBeNull();
  const other = await plans.createRoadmap(db, "bia", { ...base(), pace: 4 }, [{ ...outside("Título"), bookId: a!.id }]);
  expect((await plans.getRoadmap(db, "bia", other))!.items[0]).toMatchObject({ title: "Título", bookId: null });
  await expect(plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, [])).rejects.toThrow("pelo menos um livro");
  await expect(plans.createRoadmap(db, "ana", base(), [])).rejects.toThrow("Escolha livros");
});

test("capítulos e páginas de hoje entram no check-in, e somem quando a pessoa desmarca", async () => {
  const logs = () => db.select().from(schema.checkin);
  await markChapters(db, "ana", "rt", [1, 2], "hoje");
  await markChapters(db, "ana", "gn", [1], "antes");
  expect(await logs()).toMatchObject([{ day: today(), chapters: 2, note: "Rute 1 e 2" }]);
  await markChapters(db, "ana", "rt", [1], "desfazer");
  expect(await logs()).toMatchObject([{ chapters: 1 }]);
  await setBibleBooks(db, "ana", [], ["rt"]);
  expect(await logs()).toEqual([]);

  const [a, b] = await lib.addBooks(db, "ana", [{ title: "Novo" }, { title: "No meio" }]);
  await db.insert(schema.reading).values({ userId: "ana", bookId: b!.id, startedAt: new Date(Date.now() - 3 * 86_400_000) });
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, [a!, b!].map((x) => ({ ...outside(""), bookId: x.id })));
  const item = async (title: string) => (await plans.getRoadmap(db, "ana", id))!.items.find((i) => i.title === title)!.id;
  await plans.setPlanPage(db, "ana", await item("No meio"), 180);
  expect(await logs()).toEqual([]);
  await plans.setPlanPage(db, "ana", await item("No meio"), 200);
  await plans.setPlanPage(db, "ana", await item("Novo"), 30);
  expect((await logs()).map((l) => [l.bookId, l.pages]).sort((x, y) => Number(x[1]) - Number(y[1]))).toEqual([[b!.id, 20], [a!.id, 30]]);
  await plans.setPlanPage(db, "ana", await item("Novo"), 0);
  expect(await logs()).toHaveLength(1);
});

test("a página anotada no plano bate a meta do livro, e voltar atrás desfaz", async () => {
  const [a] = await lib.addBooks(db, "ana", [{ title: "Com meta" }]);
  await saveGoal(db, "ana", a!.id, { unit: "paginas", perDay: 20, chapters: 0, names: "", done: 0 });
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, [{ ...outside(""), bookId: a!.id }]);
  const item = (await plans.getRoadmap(db, "ana", id))!.items[0]!.id;
  const met = async (page: number) => {
    await plans.setPlanPage(db, "ana", item, page);
    return (await db.select().from(schema.checkin)).map((c) => c.goalMet);
  };
  expect([await met(19), await met(20), await met(10)]).toEqual([[false], [true], [false]]);
});

test("escolha do plano: livros por casa e páginas guardadas para todos", async () => {
  const [fam] = await db.insert(schema.family).values({ name: "Silva" }).returning();
  await db.insert(schema.familyMember).values(["ana", "bia"].map((userId) => ({ familyId: fam!.id, userId, sharesBooks: true })));
  const homes = await db.select().from(schema.resident);
  await db.insert(schema.familyHouse).values(homes.map((h) => ({ familyId: fam!.id, houseId: h.houseId })));
  await lib.addBooks(db, "ana", [{ title: "Só da Ana", author: "Lia Prado" }, { title: "Das duas", author: "Lia Prado" }]);
  await lib.addBooks(db, "bia", [{ title: "Das duas", author: "Lia Prado" }, { title: "Só da Bia", author: "Lia Prado" }]);
  await setWish(db, "ana", { title: "Quero este", author: "Lia Prado", coverUrl: null }, true);
  const groups = async (who: string) => byHouse(await getCandidates(db, who)).map((g) => [g.name, g.books.map((b) => b.title).sort()]);
  // O que as duas têm fica na casa de quem olha.
  expect(await groups("ana")).toEqual([["Casa de ana", ["Das duas", "Só da Ana"]], ["Casa de bia", ["Só da Bia"]], ["Fora da estante", ["Quero este"]]]);
  expect(await groups("bia")).toEqual([["Casa de bia", ["Das duas", "Só da Bia"]], ["Casa de ana", ["Só da Ana"]]]);

  let calls = 0;
  const info = (async (x: { title: string }) => {
    calls++;
    if (x.title === "Só da Ana") throw new Error("fora do ar");
    return { pages: x.title === "Das duas" ? { count: 320, exact: false } : null, complete: true };
  }) as unknown as Parameters<typeof findPages>[3];
  const list = await getCandidates(db, "ana");
  const key = (title: string) => list.find((b) => b.title === title)!.key;
  expect(list.every((b) => b.pages === undefined)).toBe(true);
  expect(await findPages(db, "ana", [...list.map((b) => b.key), "inventado"], info)).toEqual({
    [key("Das duas")]: { count: 320, exact: false },
    [key("Só da Ana")]: null,
    [key("Só da Bia")]: null,
    [key("Quero este")]: null,
  });
  // A bia não pergunta de novo, e só o que falhou é procurado outra vez.
  expect((await getCandidates(db, "bia")).find((b) => b.title === "Das duas")!.pages).toEqual({ count: 320, exact: false });
  expect(calls).toBe(4);
  await findPages(db, "ana", list.map((b) => b.key), info);
  expect(calls).toBe(5);
  // O plano aproveita o que já se sabe, e a correção da pessoa aparece na lista dela.
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, [{ title: "", author: "", coverUrl: null, bookId: key("Das duas") }]);
  expect(await plans.findPlanPages(db, "ana", id, info)).toEqual({ left: 0 });
  expect(calls).toBe(5);
  const item = (await plans.getRoadmap(db, "ana", id))!.items[0]!;
  expect(item.pages).toBe(320);
  await plans.setPlanPages(db, "ana", item.id, 350);
  expect((await getCandidates(db, "ana")).find((b) => b.title === "Das duas")!.pages).toEqual({ count: 350, exact: true });
});

test("plano pronto: marcar guarda capítulo e versículo, e desmarcar volta", async () => {
  const id = await plans.createRoadmap(db, "ana", { ...base(), bible: ["gn"], bibleEndsOn: addDays(today(), 364), bibleReady: "365", bibleMixed: true, bibleAgain: true }, []);
  const passages = async () => (await plans.getRoadmap(db, "ana", id))!.passages!;
  const first = await passages();
  expect(first.today.map((p) => p.track)).toEqual(["antigo", "novo", "salmos", "proverbios"]);
  for (const p of first.today) await markPassage(db, "ana", p.slices, true);
  expect((await passages()).today.every((p) => p.done)).toBe(true);
  expect(await getBibleStops(db, "bia")).toEqual([]);
  // Adiantar no mesmo capítulo e desistir deixa o trecho de hoje marcado.
  const ahead = (await passages()).next.find((p) => p.track === "proverbios")!;
  await markPassage(db, "ana", ahead.slices, true);
  await markPassage(db, "ana", ahead.slices, false);
  expect((await passages()).today).toEqual(first.today.map((p) => ({ ...p, done: true })));
  for (const p of first.today) await markPassage(db, "ana", p.slices, false);
  expect(await getBibleReads(db, "ana")).toEqual([]);
  expect((await passages()).today).toEqual(first.today);
  await expect(markPassage(db, "ana", [{ book: "gn", chapter: 1, from: 1, to: 99, end: true }], true)).rejects.toThrow("não existe");
});

test("a trilha fica na ordem em que veio e já sabe as páginas", async () => {
  const books = TRAILS[0]!.stages.flatMap((s) => s.books);
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 1 }, books.map(({ title, author }) => ({ title, author, coverUrl: null, bookId: null })), true);
  const plan = (await plans.getRoadmap(db, "ana", id))!;
  expect(plan.autoOrder).toBe(false);
  expect(plan.unchecked).toBe(0);
  expect(plan.items.map((b) => [b.title, b.pages])).toEqual(books.map((b) => [b.title, b.pages]));
  expect(plan.books!.schedule.map((s) => s.book.title)).toEqual(books.map((b) => b.title));
});

test("o link do plano deixa copiar do zero, sem contar quanto a pessoa leu", async () => {
  const [a] = await lib.addBooks(db, "ana", [{ title: "Da Ana", author: "Lia" }]);
  const start = addDays(today(), -10);
  const id = await plans.createRoadmap(db, "ana", { ...base(), name: "Meu ano", startsOn: start, pace: 4, bible: ["rt"], bibleEndsOn: addDays(start, 30) }, [{ title: "", author: "", coverUrl: null, bookId: a!.id }, outside("B")], true);
  const item = (await plans.getRoadmap(db, "ana", id))!.items[0]!.id;
  await plans.setPlanPages(db, "ana", item, 300);
  await plans.setPlanPage(db, "ana", item, 120);
  await db.update(schema.roadmapBook).set({ coverUrl: "/api/capa/foto" }).where(eq(schema.roadmapBook.id, item));
  await expect(plans.sharePlan(db, "bia", id)).rejects.toThrow("não encontrado");
  const code = await plans.sharePlan(db, "ana", id);
  expect(await plans.sharePlan(db, "ana", id)).toBe(code);
  const shared = (await plans.getSharedPlan(db, code))!;
  expect(shared).toMatchObject({ from: "ana", name: "Meu ano", days: 31, items: [{ title: "Da Ana", pages: 300 }, { title: "B" }] });
  expect(JSON.stringify(shared)).not.toContain("120");

  const begin = addDays(today(), 3);
  const copy = (await plans.getRoadmap(db, "bia", (await plans.copyPlan(db, "bia", code, begin)).id))!;
  expect(copy).toMatchObject({ name: "Meu ano", startsOn: begin, booksEndsOn: addDays(begin, 13), bibleBooks: ["rt"], bibleEndsOn: addDays(begin, 30), shareCode: null, autoOrder: false });
  expect(copy.items.map((b) => [b.title, b.pages, b.pagesFrom, b.page, b.bookId])).toEqual([["Da Ana", 300, "cerca", 0, null], ["B", 300, null, 0, null]].map((x, i) => (i ? [x[0], copy.items[1]!.pages, ...x.slice(2)] : x)));
  await plans.unsharePlan(db, "bia", id);
  expect(await plans.getSharedPlan(db, code)).not.toBeNull();
  await plans.unsharePlan(db, "ana", id);
  expect(await plans.getSharedPlan(db, code)).toBeNull();
  await expect(plans.copyPlan(db, "bia", code, begin)).rejects.toThrow("não funciona mais");
  expect(await plans.getSharedPlan(db, "")).toBeNull();
});

test("embaralhar só mexe nos que não começaram, e a pessoa pode equilibrar de novo", async () => {
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, ["A", "B", "C", "D"].map(outside));
  const items = async () => (await plans.getRoadmap(db, "ana", id))!.items;
  await plans.setPlanPage(db, "ana", (await items())[0]!.id, 10);
  const before = (await items()).map((b) => b.title);
  await plans.shufflePlan(db, "ana", id);
  const after = (await items()).map((b) => b.title);
  expect(after[0]).toBe("A");
  expect(after).not.toEqual(before);
  expect([...after].sort()).toEqual(before);
  expect((await plans.getRoadmap(db, "ana", id))!.autoOrder).toBe(false);
  await expect(plans.shufflePlan(db, "bia", id)).rejects.toThrow("não encontrado");
});

test("o dia do plano é cumprido ao ler tudo o que ele pediu, e desmarcar desfaz", async () => {
  const id = await plans.createRoadmap(db, "ana", { ...base(), pace: 4, bible: ["rt"], bibleEndsOn: addDays(today(), 1) }, [outside("A")]);
  const view = async () => (await plans.getRoadmap(db, "ana", id))!;
  const rows = async () => (await db.select().from(schema.roadmapDay)).map((r) => r.day);
  const save = async () => (await savePlanDays(db, "ana"), rows());
  expect(await save()).toEqual([]);
  await markChapters(db, "ana", "rt", [3, 4], "hoje");
  expect([dayMet(await view()), await save()]).toEqual([false, []]);
  const { portions } = (await view()).books!;
  await plans.setPlanPage(db, "ana", portions[0]!.book.id, portions[0]!.to);
  expect([dayMet(await view()), await save()]).toEqual([true, [today()]]);
  expect(await getPlanDays(db, "ana", [await view()], plans.isOver)).toMatchObject([{ met: 1, total: 1, streak: 1 }]);
  await markChapters(db, "ana", "rt", [3], "desfazer");
  expect(await save()).toEqual([]);
  expect(await getPlanDays(db, "ana", [await view()], plans.isOver)).toMatchObject([{ met: 0, total: 0, streak: 0 }]);
});

test("livro começado antes do plano: a página pedida para hoje conta como lida, outra é só o ponto de partida", async () => {
  const [a] = await lib.addBooks(db, "ana", [{ title: "Aberto" }]);
  await db.insert(schema.reading).values({ userId: "ana", bookId: a!.id, startedAt: new Date(Date.now() - 5 * 86_400_000) });
  const make = () => plans.createRoadmap(db, "ana", { ...base(), pace: 4 }, [{ ...outside(""), bookId: a!.id }]);
  const view = async (id: string) => (await plans.getRoadmap(db, "ana", id))!;
  const one = await view(await make());
  await plans.setPlanPage(db, "ana", one.items[0]!.id, one.books!.portions[0]!.to);
  expect(dayMet(await view(one.id))).toBe(true);
  const two = await view(await make());
  await plans.setPlanPage(db, "ana", two.items[0]!.id, 150);
  expect([(await view(two.id)).books!.readToday, dayMet(await view(two.id))]).toEqual([0, false]);
});

test("o link da leitura cronológica cria a Bíblia toda para quem acabou de abrir a conta", async () => {
  await db.insert(schema.user).values({ id: "pai", name: "Pai", email: "pai@example.com" });
  await expect(startOpenPlan(db, "pai", "cronologica", 10)).rejects.toThrow("quanto tempo");
  await expect(startOpenPlan(db, "pai", "outro", 365)).rejects.toThrow("não funciona");
  const id = await startOpenPlan(db, "pai", "cronologica", 365);
  const plan = (await plans.getRoadmap(db, "pai", id))!;
  expect(plan).toMatchObject({ name: "Leitura cronológica", startsOn: today(), bibleTimeline: true, bibleEndsOn: addDays(today(), 364), bible: { total: 1189, perDay: 4, started: true } });
  // O Início abre direto, com a leitura de hoje.
  expect((await getSetup(db, "pai")).ready).toBe(true);
  expect((await getTaste(db, "pai"))?.christian).toBe(true);
  expect(await startOpenPlan(db, "pai", "cronologica", 730)).toBe(id);
  expect(await getOpenPlan(db, "pai", "inteira")).toBeNull();
  // Quem já tem casa não vira catálogo.
  await copyFromLink(db, "bia", await plans.sharePlan(db, "pai", id), today());
  expect(await getSetup(db, "bia")).toMatchObject({ hasHouse: true, solo: false });
});
