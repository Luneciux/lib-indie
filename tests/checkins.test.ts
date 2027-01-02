import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { levelOf, streaks } from "@/lib/badges";
import { markChapters } from "@/lib/bible-reads";
import * as c from "@/lib/checkins";
import { clearHistory, getClearable } from "@/lib/clear-history";
import { addDays, today } from "@/lib/dates";
import { nextBlock, pause, readSoFar, resume, startClock, tick } from "@/lib/focus-clock";
import { getGoal, getGoals, saveGoal } from "@/lib/goals";
import * as lib from "@/lib/library";
import { rank } from "@/lib/ranking";
import { strength, yearWeeks } from "@/lib/squares";
import { answerQuiz, getQuiz, quizKey, quizProgress, quizSpot, removeQuiz, voidQuestion, writeQuiz } from "@/lib/quiz";
import { parseQuiz, quizAsk } from "@/lib/quiz-import";
import { cleanList, enough } from "@/lib/quiz-score";
import { cleanRules, readPoints, rulesText, detailOf, rulesOf, scoreBy, unitOf } from "@/lib/rules";
import * as reads from "@/lib/reading";

let db: Db;
const add = async (owner: string, title: string) => (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const check = (who: string, more: Partial<c.CheckinInput> = {}) =>
  c.saveCheckin(db, who, { id: crypto.randomUUID(), bookId: "", minutes: 0, pages: 0, chapters: 0, note: "", yesterday: false, blocks: 0, ...more });
const goal = { unit: "capitulos", perDay: 2, chapters: 10, names: "", done: 0 };
const plan = { name: "Férias", rules: { minuto: 1 }, startsOn: today(), endsOn: addDays(today(), 7) };

/** Um quiz que a antiga IA do app deixou pronto, ou vazio, por não conhecer o livro. */
const keepQuiz = (db: Db, key: string, questions: schema.QuizQuestion[]) =>
  db.insert(schema.bookQuiz).values({ key, questions }).onConflictDoUpdate({ target: schema.bookQuiz.key, set: { questions } });

/** Ana e bia são da mesma família. O caio é amigo da ana. A duda não conhece ninguém. */
beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "ana", "familia", silva));
  await lib.acceptInvite(db, "caio", await lib.createInvite(db, "ana", "amigo"));
});

test("a sequência aguenta até o fim do dia seguinte", () => {
  expect(streaks(["2026-12-27", "2026-12-28"], "2026-12-29")).toEqual({ streak: 2, best: 2 });
  expect(streaks(["2026-12-26", "2026-12-27"], "2026-12-29")).toEqual({ streak: 0, best: 2 });
  expect(streaks(["2026-12-31", "2027-01-01", "2027-01-02", "2026-12-01"], "2027-01-02")).toEqual({ streak: 3, best: 3 });
  expect(streaks([], "2027-01-02")).toEqual({ streak: 0, best: 0 });
});

test("os níveis pedem cada vez mais pontos", () => {
  expect([0, 99, 100, 299, 300].map((p) => levelOf(p).level)).toEqual([1, 1, 2, 2, 3]);
  expect(levelOf(150)).toEqual({ level: 2, from: 100, to: 300 });
});

test("o check-in soma uma vez, mesmo mandado de novo", async () => {
  await check("ana", { yesterday: true });
  const id = crypto.randomUUID();
  const first = await check("ana", { id, minutes: 60 });
  // Cada badge ganha soma 15 aos 10 do dia.
  expect(first).toMatchObject({ streak: 2, points: 10 + first.badges.length * 15 });
  expect(first.badges.map((b) => b.name)).toContain("Aquecimento");
  expect(await check("ana", { id, minutes: 60 })).toMatchObject({ streak: 2, points: 0, badges: [] });
  expect(await c.getStats(db, "ana")).toMatchObject({ minutes: 60, days: 2 });
  await c.deleteCheckin(db, "bia", id);
  expect((await c.getStats(db, "ana")).days).toBe(2);
  await c.deleteCheckin(db, "ana", id);
  expect((await c.getStats(db, "ana")).days).toBe(1);
  await expect(check("ana", { minutes: -1 })).rejects.toThrow();
  await expect(check("ana", { minutes: 1.5 })).rejects.toThrow();
  await expect(check("ana", { blocks: 9 })).rejects.toThrow();
  await expect(check("duda", { bookId: await add("ana", "Duna") })).rejects.toThrow("não encontrado");
});

test("a meta do dia vale uma vez, e apagar o check-in desfaz o progresso", async () => {
  const bookId = await add("ana", "Duna");
  await saveGoal(db, "ana", bookId, goal);
  expect((await reads.getReadingNow(db, "ana")).map((r) => r.bookId)).toEqual([bookId]);
  const reading = async (input: Parameters<typeof check>[1]) => {
    const { goalMet, points, badges } = await check("ana", input);
    return { goalMet, points: points - badges.length * 15 };
  };
  expect(await reading({ bookId, chapters: 1 })).toEqual({ goalMet: false, points: 15 });
  const id = crypto.randomUUID();
  expect(await reading({ id, bookId, chapters: 1 })).toEqual({ goalMet: true, points: 25 });
  expect(await reading({ bookId, chapters: 1 })).toEqual({ goalMet: false, points: 5 });
  expect(await getGoal(db, "ana", bookId)).toMatchObject({ done: 3, today: 3 });
  await c.deleteCheckin(db, "ana", id);
  expect(await getGoal(db, "ana", bookId)).toMatchObject({ done: 2, today: 2 });
  // Corrigir o que já li não perde os check-ins.
  await saveGoal(db, "ana", bookId, { ...goal, done: 7 });
  expect((await getGoal(db, "ana", bookId))!.done).toBe(7);
  await expect(check("ana", { bookId, chapters: 9 })).rejects.toThrow("faltam só 3 capítulos");
  await check("ana", { bookId, chapters: 3 });
  expect((await getGoal(db, "ana", bookId))!.done).toBe(10);
  await reads.finishReading(db, "ana", bookId);
  expect(await getGoals(db, "ana")).toEqual([]);
  await saveGoal(db, "ana", bookId, { ...goal, names: "Um\n\n Dois ", done: 0 });
  expect(await getGoal(db, "ana", bookId)).toMatchObject({ chapters: 2, names: ["Um", "Dois"] });
  await expect(saveGoal(db, "ana", bookId, { ...goal, chapters: 0 })).rejects.toThrow("quantos capítulos");
  await expect(saveGoal(db, "duda", bookId, goal)).rejects.toThrow("não encontrado");
});

test("o placar soma o período, e a estante antiga não conta", async () => {
  await check("bia", { minutes: 30 });
  await check("caio", { minutes: 50 });
  await check("duda", { minutes: 90 });
  await reads.setRead(db, "bia", [await add("bia", "Velho")], []);
  const novo = await add("bia", "Novo");
  await db.insert(schema.reading).values({ userId: "bia", bookId: novo, startedAt: new Date(Date.now() - 60_000) });
  await reads.finishReading(db, "bia", novo);
  const scores = await c.scoresOf(db, ["ana", "bia", "caio"], today(), today());
  expect(rank(scores, "minutos").map((s) => [s.id, s.points, s.place])).toEqual([["caio", 50, 1], ["bia", 30, 2], ["ana", 0, 3]]);
  expect(scores.find((s) => s.id === "bia")).toMatchObject({ livros: 1, pontos: 60 });
});

test("o livro do check-in só aparece para quem pode ver", async () => {
  const bookId = await add("bia", "Diário");
  await check("ana", { bookId });
  expect((await c.getFeed(db, "bia"))[0]!.book).toMatchObject({ title: "Diário", href: `/livro/${bookId}` });
  expect((await c.getFeed(db, "caio"))[0]!.book).toMatchObject({ title: "Diário", href: null });
  await db.update(schema.book).set({ privacy: "escondido" }).where(eq(schema.book.id, bookId));
  expect((await c.getFeed(db, "caio"))[0]!.book).toBeNull();
  expect((await c.getFeed(db, "ana"))[0]!.book).toBeNull();
  expect(await c.getFeed(db, "duda")).toEqual([]);
});

test("disputa: só entra quem foi chamado e aceitou", async () => {
  const id = await c.createChallenge(db, "ana", { ...plan, people: ["bia", "caio", "duda"] });
  expect(await c.getChallengeInvites(db, "duda")).toEqual([]);
  await expect(c.answerChallenge(db, "duda", id, true)).rejects.toThrow("não vale");
  expect(await c.getChallenge(db, "bia", id)).toBeNull();
  await c.answerChallenge(db, "bia", id, true);
  await c.answerChallenge(db, "caio", id, false);
  await check("bia", { minutes: 10 });
  const found = (await c.getChallenge(db, "bia", id))!;
  expect(found.scores.map((s) => [s.id, s.minutos])).toEqual([["ana", 0], ["bia", 10]]);
  expect(found.waiting).toEqual([]);
  await expect(c.updateChallenge(db, "bia", id, { ...plan, people: [] })).rejects.toThrow("Só quem criou");
  await expect(c.deleteChallenge(db, "bia", id)).rejects.toThrow("Só quem criou");
  await expect(c.createChallenge(db, "ana", { ...plan, endsOn: "2026-02-31", people: [] })).rejects.toThrow("começo e o fim");
  await expect(c.leaveChallenge(db, "ana", id)).rejects.toThrow("Você criou");
  // Encerrado, quem ficou em primeiro ganha a vitória, se teve com quem disputar.
  await check("ana", { minutes: 5 });
  await db.update(schema.challenge).set({ startsOn: addDays(today(), -5), endsOn: addDays(today(), -1) }).where(eq(schema.challenge.id, id));
  await db.update(schema.checkin).set({ day: addDays(today(), -1) });
  expect([(await c.getStats(db, "bia")).wins, (await c.getStats(db, "ana")).wins]).toEqual([1, 0]);
});

test("o check-in de outra parte do app atualiza o mesmo dia", async () => {
  const day = { source: "biblia", day: today(), note: "Gênesis 1" };
  await c.setDayCheckin(db, "ana", { ...day, chapters: 1 });
  await c.setDayCheckin(db, "ana", { ...day, chapters: 3 });
  expect(await c.getStats(db, "ana")).toMatchObject({ days: 1, chapters: 3, points: 25 });
  await c.setDayCheckin(db, "ana", { ...day, chapters: 0 });
  expect((await c.getStats(db, "ana")).days).toBe(0);
  await expect(c.setDayCheckin(db, "ana", { ...day, day: addDays(today(), 1), chapters: 1 })).rejects.toThrow("Dia inválido");
});

test("o relógio soma só a leitura, e um celular largado conta um bloco", () => {
  const min = 60_000;
  const start = startClock("x", "25", "", 0);
  const paused = pause(start, 10 * min);
  expect(readSoFar(paused, 99 * min)).toBe(10 * min);
  const back = resume(paused, 100 * min);
  const rest = tick(back, 116 * min);
  expect(rest).toMatchObject({ phase: "pausa", blocks: 1, since: 115 * min });
  const left = tick(start, 500 * min);
  expect(left).toMatchObject({ phase: "espera", blocks: 1 });
  expect(readSoFar(left, 900 * min)).toBe(25 * min);
  expect(readSoFar(nextBlock(left, 900 * min), 905 * min)).toBe(30 * min);
  expect(readSoFar(tick(startClock("x", "livre", "", 0), 999 * min), 999 * min)).toBe(180 * min);
});

test("os quadradinhos vão até hoje e ficam mais fortes com mais leitura", () => {
  const weeks = yearWeeks("2026-12-29");
  expect([weeks.length, weeks[0]![0], weeks.at(-1)]).toEqual([53, "2025-12-28", ["2026-12-27", "2026-12-28", "2026-12-29"]]);
  const none = { minutes: 0, pages: 0, chapters: 0, goalMet: false };
  expect([undefined, none, { ...none, chapters: 1 }, { ...none, goalMet: true }, { ...none, minutes: 60 }].map(strength)).toEqual([0, 1, 2, 3, 4]);
});

test("as regras da disputa dizem o que conta e quanto vale", async () => {
  await expect(c.createChallenge(db, "ana", { ...plan, rules: {}, people: [] })).rejects.toThrow("Escolha o que vale");
  expect([cleanRules({ pagina: 0 }), cleanRules({ pagina: 1.255 }), cleanRules({ pagina: Number.NaN }), cleanRules({ outra: 5 })]).toEqual([null, null, null, null]);
  await check("ana", { minutes: 40, pages: 30, chapters: 2 });
  const id = await c.createChallenge(db, "ana", { ...plan, rules: { pagina: 2, dia: 10 }, people: [] });
  const [ana] = (await c.getChallenge(db, "ana", id))!.scores;
  expect(ana!.pontos).toBe(70);
  expect(detailOf({ pagina: 2, dia: 10 }, ana!)).toBe("30 páginas, 1 dia");
  // Ponto quebrado: 0,1 três vezes é 0,3, sem sobra que desfaça um empate.
  expect(["0,25", " 0.25 ", "50", "", "abc"].map(readPoints)).toEqual([0.25, 0.25, 50, NaN, NaN]);
  expect(cleanRules({ pagina: 0.29, livro: 0.01 })).toEqual({ pagina: 0.29, livro: 0.01 });
  const half = await c.createChallenge(db, "ana", { ...plan, rules: { pagina: 0.25, capitulo: 0.1, dia: 0.1 }, people: [] });
  const found = (await c.getChallenge(db, "ana", half))!;
  expect(found.scores[0]!.pontos).toBe(7.8);
  expect((await c.getChallengeLog(db, "ana", found)).map((r) => r.points)).toEqual([7.8]);
  expect(rulesText({ pagina: 0.25, livro: 50 })).toBe("Página lida vale 0,25; livro terminado vale 50");
  // As disputas criadas antes das regras seguem a medida que guardavam.
  expect(scoreBy(rulesOf({ metric: "minutos", rules: null }), ana!)).toBe(40);
  expect([unitOf({ pagina: 1 }).many, unitOf({ pagina: 2 }).many]).toEqual(["páginas", "pontos"]);
});

test("a disputa escolhe se o capítulo da Bíblia vale ponto", async () => {
  await markChapters(db, "ana", "gn", [1, 2, 3], "hoje");
  await markChapters(db, "ana", "ex", [1, 2], "antes");
  await check("ana", { bookId: await add("ana", "Bíblia de Estudo"), chapters: 1 });
  await check("ana", { bookId: await add("ana", "Mar"), chapters: 2 });
  const see = async (id: string) => {
    const found = (await c.getChallenge(db, "ana", id))!;
    const log = await c.getChallengeLog(db, "ana", found);
    const points = found.scores[0]!.pontos;
    expect(log.reduce((n, r) => n + r.points, 0)).toBe(points);
    return { points, parts: log.map((r) => r.parts).sort() };
  };
  const make = (rules: Record<string, number>) => c.createChallenge(db, "ana", { ...plan, rules, people: [] });
  const both = await make({ capitulo: 5, biblia: 10 });
  expect(await see(both)).toEqual({ points: 50, parts: ["1 capítulo da Bíblia", "2 capítulos", "3 capítulos da Bíblia"] });
  expect((await see(await make({ capitulo: 5 }))).points).toBe(10);
  expect((await see(await make({ biblia: 1 }))).points).toBe(4);
  await expect(make({ biblia: 0 })).rejects.toThrow("Escolha o que vale");
  // Disputa de antes desta regra: a Bíblia continua contando como os outros capítulos.
  await db.update(schema.challenge).set({ rules: { capitulo: 5 } }).where(eq(schema.challenge.id, both));
  expect((await see(both)).points).toBe(30);
  expect([await c.inBibleChallenge(db, "ana"), await c.inBibleChallenge(db, "bia")]).toEqual([true, false]);
  // Desmarcar tira os pontos.
  await markChapters(db, "ana", "gn", [1], "desfazer");
  expect((await see(both)).points).toBe(25);
});

test("quiz: só quem leu responde, uma vez, e vale na disputa", async () => {
  const work = { title: "Dom Casmurro", author: "Machado de Assis" };
  const key = quizKey(work);
  const [{ id: bookId }] = (await lib.addBooks(db, "ana", [work])) as [{ id: string }];
  const questions = [0, 1, 2].map((n) => ({ text: `P${n}`, options: ["a", "b", "c", "d"], answer: n }));
  await expect(answerQuiz(db, "ana", bookId, [0, 1, 2])).rejects.toThrow("marcar o livro como lido");
  await reads.startReading(db, "ana", bookId);
  await reads.finishReading(db, "ana", bookId);
  expect(await getQuiz(db, "ana", { key })).toEqual({ state: "new" });
  await keepQuiz(db, key, []);
  expect(await getQuiz(db, "ana", { key })).toEqual({ state: "new" });
  await keepQuiz(db, key, questions);
  const open = await getQuiz(db, "ana", { key });
  expect(open).toMatchObject({ state: "open" });
  expect(JSON.stringify(open)).not.toContain("answer");
  await expect(answerQuiz(db, "ana", bookId, [0, 1])).rejects.toThrow("Responda todas");
  await expect(voidQuestion(db, "ana", bookId, 0)).rejects.toThrow("Responda ao quiz");
  await answerQuiz(db, "ana", bookId, [0, 1, 3]);
  await answerQuiz(db, "ana", bookId, [0, 1, 2]);
  expect(await getQuiz(db, "ana", { key })).toMatchObject({ state: "done", right: 2, total: 3 });
  const id = await c.createChallenge(db, "ana", { ...plan, rules: { quiz: 10 }, people: [] });
  const points = async () => (await c.getChallenge(db, "ana", id))!.scores[0]!.pontos;
  expect(await points()).toBe(20);
  await voidQuestion(db, "ana", bookId, 0);
  expect(await points()).toBe(10);
  // Livro terminado fora do período não soma.
  await db.update(schema.reading).set({ startedAt: new Date("2020-01-01"), finishedAt: new Date("2020-01-02") });
  expect(await points()).toBe(0);
  expect(quizKey({ title: "Dom Casmurro ", author: "Assis, Machado de" })).toBe(quizKey(work));
});

test("recusa as perguntas incompletas, e menos de três não fazem um quiz", () => {
  const good = (n: number) => ({ pergunta: `P${n}`, certa: "sim", erradas: ["a", "b", "c"] });
  const read = cleanList([good(1), good(2), { ...good(3), erradas: ["a", "a", "b"] }, good(4)]);
  expect(read.map((q) => q.text)).toEqual(["P1", "P2", "P4"]);
  expect(read.every((q) => q.options[q.answer] === "sim")).toBe(true);
  expect([enough(read).length, enough(read.slice(1)).length, cleanList("não sei")]).toEqual([3, 0, []]);
});

test("quem chega primeiro cria o quiz com uma IA de fora", async () => {
  const [{ id: bookId }] = (await lib.addBooks(db, "ana", [{ title: "Vento Norte", author: "Lia Prado" }])) as [{ id: string }];
  await saveGoal(db, "ana", bookId, { ...goal, chapters: 3, done: 1, names: "A chegada" });
  expect(await getQuiz(db, "ana", await quizSpot(db, "ana", bookId, 1))).toEqual({ state: "new" });
  expect(quizAsk({ title: "Vento Norte", author: "Lia Prado" }, { number: 1, name: "A chegada", total: 3 })).toContain('1 ("A chegada")');
  const written = [1, 2, 3].map((n) => ({ pergunta: `E${n}`, certa: "sim", erradas: ["a", "b", "c"] }));
  // As IAs respondem com texto em volta, por capítulo ou só com a lista.
  const pasted = parseQuiz(`Claro!\n\`\`\`json\n${JSON.stringify({ capitulos: [{ numero: 1, perguntas: written }] })}\n\`\`\``);
  expect(pasted).toEqual(written);
  expect(parseQuiz(JSON.stringify(written))).toEqual(written);
  expect(parseQuiz('{“perguntas”: [{“pergunta”: “E1”, “certa”: “sim”}]}')).toEqual([{ pergunta: "E1", certa: "sim", erradas: ["", "", ""] }]);
  expect([parseQuiz('{"perguntas": []}'), parseQuiz("não conheço")]).toEqual([[], null]);
  await writeQuiz(db, "ana", bookId, pasted, 1);
  expect(await getQuiz(db, "ana", await quizSpot(db, "ana", bookId, 1))).toMatchObject({ state: "mine" });
  await expect(writeQuiz(db, "ana", bookId, pasted, 1)).rejects.toThrow("já tem perguntas");
});

test("quiz por capítulo, perguntas de quem leu e platina", async () => {
  const work = { title: "Vento Sul", author: "Lia Prado" };
  const [{ id: bookId }] = (await lib.addBooks(db, "ana", [work])) as [{ id: string }];
  const questions = [0, 1, 2, 3, 0].map((answer, n) => ({ text: `P${n}`, options: ["a", "b", "c", "d"], answer }));
  await saveGoal(db, "ana", bookId, { ...goal, chapters: 3, done: 1 });
  await expect(quizSpot(db, "ana", bookId, 2)).rejects.toThrow("marcar o capítulo");
  await expect(quizSpot(db, "ana", bookId, 4)).rejects.toThrow("não está na sua meta");
  await check("ana", { bookId, chapters: 2 });
  const spots = await Promise.all([1, 2, 3].map((n) => quizSpot(db, "ana", bookId, n)));
  await keepQuiz(db, spots[0]!.key, questions);
  await keepQuiz(db, spots[1]!.key, []);
  await keepQuiz(db, spots[2]!.key, []);

  // Sem passar, a certa continua escondida e dá para tentar de novo.
  await answerQuiz(db, "ana", bookId, [0, 0, 0, 0, 1], 1);
  const failed = await getQuiz(db, "ana", spots[0]!);
  expect(failed).toMatchObject({ state: "done", passed: false, right: 1 });
  expect(failed.state === "done" && failed.questions.map((q) => q.answer)).toEqual([0, null, null, null, null]);
  await answerQuiz(db, "ana", bookId, [0, 1, 2, 0, 1], 1);
  expect(await getQuiz(db, "ana", spots[0]!)).toMatchObject({ passed: true, right: 3 });
  await answerQuiz(db, "ana", bookId, [0, 1, 2, 3, 0], 1);
  expect(await getQuiz(db, "ana", spots[0]!)).toMatchObject({ right: 3 });

  // Quem leu escreve o que ficou sem perguntas, e não responde às próprias.
  const written = [1, 2, 3].map((n) => ({ pergunta: `E${n}`, certa: "sim", erradas: ["a", "b", "c"] }));
  await expect(writeQuiz(db, "ana", bookId, written.slice(1), 3)).rejects.toThrow("de 3 a 5");
  await expect(writeQuiz(db, "ana", bookId, written, 1)).rejects.toThrow("já tem perguntas");
  await writeQuiz(db, "ana", bookId, written, 3);
  expect(await getQuiz(db, "ana", spots[2]!)).toMatchObject({ state: "mine", answered: 0 });
  await expect(answerQuiz(db, "ana", bookId, [0, 0, 0], 3)).rejects.toThrow("Você criou");
  await removeQuiz(db, "ana", bookId, 3);
  expect(await getQuiz(db, "ana", spots[2]!)).toEqual({ state: "new" });
  await writeQuiz(db, "ana", bookId, written, 3);

  // Platina: falta terminar o livro e o quiz dele. Capítulo sem quiz, ou com quiz meu, não segura.
  const trail = async () => quizProgress(db, "ana", (await getGoal(db, "ana", bookId))!, true);
  expect(await trail()).toEqual({ chapters: ["passed", "unknown", "mine"], final: "open", platinum: false });
  await reads.finishReading(db, "ana", bookId);
  await keepQuiz(db, quizKey(work), questions);
  await answerQuiz(db, "ana", bookId, [3, 3, 3, 3, 3]);
  expect((await trail()).platinum).toBe(true);
  expect(await c.getStats(db, "ana")).toMatchObject({ platinum: 1, right: 4, perfect: 0 });
  expect(await c.getStats(db, "bia")).toMatchObject({ platinum: 0, right: 0 });
  // O capítulo não conta na disputa.
  const id = await c.createChallenge(db, "ana", { ...plan, rules: { quiz: 10 }, people: [] });
  expect((await c.getChallenge(db, "ana", id))!.scores[0]!.pontos).toBe(10);
});

test("avaliação e resenha valem uma vez por livro, badge e pontos na disputa", async () => {
  const [one] = [await add("ana", "Ilha")];
  const body = "Gostei muito da ilha. ".repeat(12);
  const id = await c.createChallenge(db, "ana", { ...plan, rules: { avaliacao: 10, resenha: 30 }, people: [] });
  const points = async () => (await c.getChallenge(db, "ana", id))!.scores[0]!.pontos;
  await db.insert(schema.essay).values({ userId: "ana", bookId: one, title: "A ilha", body: "Bom." });
  await db.insert(schema.review).values({ userId: "ana", bookId: one, answers: {}, score: 80 });
  expect(await points()).toBe(10);
  await db.update(schema.essay).set({ body });
  expect(await points()).toBe(40);
  expect(await c.getStats(db, "ana")).toMatchObject({ reviews: 1, essays: 1 });
  // Mudar hoje uma avaliação antiga não soma, e apagar a resenha tira os pontos.
  await db.update(schema.review).set({ createdAt: new Date("2020-01-01") });
  expect(await points()).toBe(30);
  await db.delete(schema.essay);
  expect(await points()).toBe(0);
});

test("limpar o histórico do livro leva o quiz do livro e o dos capítulos", async () => {
  const work = { title: "Mar", author: "Lia Prado" };
  const [{ id: bookId }] = (await lib.addBooks(db, "ana", [work])) as [{ id: string }];
  const key = quizKey(work);
  for (const k of [key, `${key}:1de3:`, "marte:prado:1de3:"]) {
    await keepQuiz(db, k, [{ text: "?", options: ["a", "b", "c", "d"], answer: 0 }]);
    await db.insert(schema.quizResult).values({ key: k, userId: "ana", answers: [0], day: today() });
  }
  const ids = (await getClearable(db, "ana", { bookId })).map((i) => i.id);
  expect(ids).toHaveLength(2);
  await clearHistory(db, "ana", { ids, onlyToday: false });
  expect((await db.select().from(schema.quizResult)).map((r) => r.key)).toEqual(["marte:prado:1de3:"]);
});

test("os check-ins do mesmo livro no mesmo dia viram uma linha, sem perder nenhum", async () => {
  const [one, two] = [await add("ana", "Ilha"), await add("ana", "Mar")];
  await check("ana", { bookId: one, pages: 30, note: "Bom" });
  await check("ana", { bookId: one, minutes: 10 });
  await check("ana", { bookId: two });
  await check("ana", { bookId: one, pages: 5, yesterday: true });
  await check("bia", { bookId: one });
  const feed = await c.getFeed(db, "ana");
  expect(feed).toHaveLength(4);
  const both = feed.find((f) => f.logs.length === 2)!;
  expect(both).toMatchObject({ day: today(), pages: 30, minutes: 10, isMine: true, book: { title: "Ilha" } });
  await c.deleteCheckin(db, "ana", both.logs[0]!.id);
  expect((await c.getFeed(db, "ana")).map((f) => f.logs.length)).toEqual([1, 1, 1, 1]);
});

test("o histórico da disputa explica o placar inteiro, sem contar livro escondido", async () => {
  const rules = { pagina: 1, livro: 50, dia: 10, minuto: 1, meta: 20, capitulo: 5, biblia: 5, quiz: 10, avaliacao: 10, resenha: 30 };
  const id = await c.createChallenge(db, "ana", { ...plan, rules, people: ["bia", "caio"] });
  for (const who of ["bia", "caio"]) await c.answerChallenge(db, who, id, true);
  const [mine, secret] = [await add("ana", "Vento Sul"), await add("caio", "Segredo")];
  await saveGoal(db, "ana", mine, { ...goal, done: 0 });
  await check("ana", { bookId: mine, pages: 30, chapters: 2 });
  await check("ana", { bookId: mine, minutes: 15 });
  await check("bia", { minutes: 5 });
  await c.setDayCheckin(db, "ana", { source: "biblia", day: today(), chapters: 3 });
  await reads.finishReading(db, "ana", mine);
  await db.update(schema.reading).set({ startedAt: new Date(Date.now() - 86_400_000) });
  await check("caio", { bookId: secret, pages: 7 });
  await db.update(schema.book).set({ privacy: "escondido" }).where(eq(schema.book.id, secret));
  for (const who of ["ana", "bia", "caio"]) {
    const found = (await c.getChallenge(db, who, id))!;
    const log = await c.getChallengeLog(db, who, found);
    for (const s of found.scores) expect(log.filter((r) => r.who === s.id).reduce((n, r) => n + r.points, 0)).toBe(s.pontos);
    // O livro escondido só tem nome para o dono.
    expect(log.find((r) => r.who === "caio")!.title).toBe(who === "caio" ? "Segredo" : "Um livro");
  }
  const log = await c.getChallengeLog(db, "ana", (await c.getChallenge(db, "ana", id))!);
  expect(log.filter((r) => r.who === "ana").map((r) => [r.title, r.points])).toEqual([["Vento Sul", 135], ["Bíblia", 15]]);
  expect(log.find((r) => r.title === "Vento Sul")!.parts).toBe("30 páginas, livro terminado, dia com leitura, 15 minutos, meta batida, 2 capítulos");
});
