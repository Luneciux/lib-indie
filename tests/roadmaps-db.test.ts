import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { getBibleReads, markChapters, setBibleBooks } from "@/lib/bible-reads";
import { today } from "@/lib/dates";
import { saveGoal } from "@/lib/goals";
import * as lib from "@/lib/library";
import { addDays, EVERY_DAY } from "@/lib/plan-days";
import { finishReading, getReadShelf, setRead } from "@/lib/reading";
import * as plans from "@/lib/roadmaps";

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
