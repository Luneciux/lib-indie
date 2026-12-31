import { beforeEach, expect, test, vi } from "vitest";
import type { PlanReading } from "@/lib/bible-reader";
import { addDays, today } from "@/lib/dates";
import { assetsIn, fontsIn, isWhole } from "@/lib/offline";
import { flushMarks, keepMark, waitingMarks, withMarks } from "@/lib/offline-marks";

const slice = (from: number, to: number, end = false) => ({ book: "sl", chapter: 119, from, to, end });
const plans: PlanReading[] = [{ id: "p", name: "Plano", slices: [{ ...slice(1, 88), done: false }, { ...slice(89, 176, true), done: true }, { book: "gn", chapter: 1, from: 1, to: 31, end: true, done: false }] }];

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
});

test("a marca feita sem internet aparece na leitura, e a última vale", () => {
  keepMark("ana", { on: true, book: "sl", chapter: 119, slice: slice(1, 88) });
  keepMark("ana", { on: true, book: "gn", chapter: 1 });
  keepMark("ana", { on: true, book: "rt", chapter: 2 });
  keepMark("ana", { on: false, book: "rt", chapter: 2 });
  expect(waitingMarks("ana")).toHaveLength(3);
  const seen = withMarks(plans, ["rt 2"], waitingMarks("ana"));
  expect(seen.plans[0]!.slices.map((s) => s.done)).toEqual([true, true, true]);
  expect(seen.readToday).toEqual(["gn 1"]);
  // Amanhã, a marca de hoje não conta como leitura do dia.
  expect(withMarks(plans, [], waitingMarks("ana"), addDays(today(), 1)).readToday).toEqual([]);
});

test("a fila só sai do aparelho quando chega ao servidor, e só a de quem está na conta", async () => {
  keepMark("ana", { on: true, book: "rt", chapter: 1 });
  keepMark("bia", { on: true, book: "rt", chapter: 1 });
  expect(keepMark(null, { on: true, book: "rt", chapter: 1 })).toBe(false);
  const post = vi.fn().mockRejectedValueOnce(new TypeError("sem rede")).mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", post);
  vi.stubGlobal("dispatchEvent", vi.fn());
  expect(await flushMarks("ana")).toBe(false);
  expect(waitingMarks("ana")).toHaveLength(1);
  expect(await flushMarks("ana")).toBe(true);
  expect(waitingMarks("ana")).toEqual([]);
  expect(waitingMarks("bia")).toHaveLength(1);
});

test("os arquivos de uma tela, e a tela quebrada que não serve de cópia", () => {
  expect(assetsIn(`<script src="/_next/static/chunks/0a-b~c.js"></script>"static/chunks/0a-b~c.js" <link href="/_next/static/media/x.p.woff2">`)).toEqual(["/_next/static/chunks/0a-b~c.js", "/_next/static/media/x.p.woff2"]);
  // Como na Vercel.
  expect(assetsIn(`"/_next/static/immutable/chunks/3b-ax.css"`)).toEqual(["/_next/static/immutable/chunks/3b-ax.css"]);
  expect(fontsIn("src:url(../media/a-s.p.x_.woff2)", "/_next/static/immutable/chunks/3b-ax.css")).toEqual(["/_next/static/immutable/media/a-s.p.x_.woff2"]);
  expect(isWhole("<html><body>ok</body></html>")).toBe(true);
  expect(isWhole("<html><body>ok")).toBe(false);
  expect(isWhole(`<html><script>$RX("B:0","1")</script></html>`)).toBe(false);
});
