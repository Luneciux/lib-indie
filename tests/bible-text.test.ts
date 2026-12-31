import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { planReadings } from "@/lib/bible-reader";
import { findPlace, neighbor, numberOf, parseBook, plain, READABLE, searchText } from "@/lib/bible-text";
import { versesIn } from "@/lib/bible-verses";
import { originalOf, PLACES } from "@/lib/bible-words";
import type { PlanView } from "@/lib/roadmaps";

const load = (id: string) => parseBook(JSON.parse(readFileSync(`public/textos/biblia-livre/${id}.json`, "utf8")));

// Atos 28.29 veio sem texto no arquivo original, só com a nota.
test("os 66 livros estão inteiros, com todos os capítulos e versículos em ordem", () => {
  expect(READABLE).toHaveLength(66);
  const wrong = READABLE.flatMap((b) => {
    const chapters = load(b.id);
    if (chapters.length !== b.chapters) return [`${b.id}: ${chapters.length} capítulos`];
    return chapters.flatMap((c, i) => {
      const numbers = c.verses.flatMap((v) => String(v.n).split("-").map(Number));
      const ok = numbers.length === versesIn(b.id, i + 1) && numbers.every((n, k) => n === k + 1);
      const clean = c.verses.every((v) => (plain(v.text).trim() || `${b.id} ${i + 1}.${v.n}` === "at 28.29") && !/[\\{]/.test(v.text) && (v.text.match(/\^/g) ?? []).length === v.notes.length && (v.text.match(/\*/g) ?? []).length % 2 === 0);
      return ok && clean ? [] : [`${b.id} ${i + 1}`];
    });
  });
  expect(wrong).toEqual([]);
});

test("acha a passagem pelo nome, pela sigla e pela metade do nome", () => {
  expect(findPlace("João 3.16")).toEqual({ book: "joao", chapter: 3, verse: 16 });
  expect(findPlace("jo 3:16")).toEqual({ book: "joao", chapter: 3, verse: 16 });
  expect(findPlace("Jó 3")).toEqual({ book: "jo", chapter: 3 });
  expect(findPlace("1 cor 13")).toEqual({ book: "1co", chapter: 13 });
  expect(findPlace("salmos 23")).toEqual({ book: "sl", chapter: 23 });
  expect(findPlace("sl 151")).toBeNull();
  expect(findPlace("amor")).toBeNull();
  expect(findPlace("graça")).toBeNull();
});

test("busca palavras sem ligar para acento", () => {
  const hits = searchText("principio palavra", [{ book: "joao", chapters: load("joao") }]);
  expect(hits.map((h) => `${h.chapter}.${numberOf(h.verse)}`)).toContain("1.1");
});

test("passa de um livro para o outro e para nas pontas", () => {
  expect(neighbor({ book: "ml", chapter: 4 }, 1)).toEqual({ book: "mt", chapter: 1 });
  expect(neighbor({ book: "ex", chapter: 1 }, -1)).toEqual({ book: "gn", chapter: 50 });
  expect(neighbor({ book: "gn", chapter: 1 }, -1)).toBeNull();
  expect(neighbor({ book: "ap", chapter: 22 }, 1)).toBeNull();
});

test("a leitura do plano sai trecho por trecho, cada um com a sua marca", () => {
  const today = "2027-01-05";
  const slices = [
    { book: "sl", chapter: 1, from: 1, to: 6, end: true },
    { book: "sl", chapter: 2, from: 1, to: 12, end: true },
  ];
  const half = { book: "lc", chapter: 1, from: 1, to: 38, end: false };
  const plan = { id: "p", name: "Plano", today, passages: { today: [{ track: "a", label: "", name: "", slices, done: false }, { track: "b", label: "", name: "", slices: [half], done: false }] } };
  const chapters = { id: "q", name: "Outro", today, passages: null, bible: { today: [{ book: "rt", chapter: 1, done: true }] } };
  const idle = { id: "r", name: "Parado", today, passages: null, bible: { today: [] } };
  const got = planReadings([plan, chapters, idle] as unknown as PlanView[], [{ book: "sl", chapter: 1, day: today }, { book: "sl", chapter: 2, day: "2027-01-01" }], [{ book: "lc", chapter: 1, verse: 20, day: today }]);
  expect(got.map((p) => [p.id, p.slices.map((s) => s.done)])).toEqual([["p", [true, false, false]], ["q", [true]]]);
  expect(got[1]!.slices[0]).toMatchObject({ from: 1, to: 22, end: true });
});

test("cada palavra no original acha o seu lugar no versículo, e nenhum livro fica sem", () => {
  const wrong = PLACES.filter((place) => {
    const [book, chapter, n] = place.split(/[ .]/) as [string, string, string];
    const verse = load(book)[Number(chapter) - 1]!.verses.find((v) => numberOf(v) === Number(n))!;
    const word = originalOf(book, Number(chapter), verse);
    // A frase precisa caber em um pedaço só, sem nota nem itálico no meio.
    return !word || !verse.text.split(/[*^]/).some((part) => part.includes(word.phrase));
  });
  expect(wrong).toEqual([]);
  expect(new Set(PLACES).size).toBe(PLACES.length);
  expect(READABLE.filter((b) => !PLACES.some((p) => p.startsWith(`${b.id} `)))).toEqual([]);
});
