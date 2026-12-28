import { expect, test } from "vitest";
import { applyFilters, groupHouses, NO_FILTERS, readFilters, readOpened, writeFilters, writeOpened, type ShelfItem } from "@/lib/shelf-filter";

const item = (title: string, extra: Partial<ShelfItem> = {}): ShelfItem => ({
  id: title,
  title,
  author: "",
  coverUrl: null,
  isMine: true,
  ownerId: "ana",
  houseId: null,
  addedAt: 0,
  withWhom: null,
  outside: false,
  genre: "",
  themes: [],
  privacy: "aberto",
  late: false,
  lists: [], score: null,
  ...extra,
});
const items = [
  item("Vidas Secas", { author: "Graciliano Ramos", addedAt: 3, genre: "Romance", themes: ["Família"] }),
  item("Água Viva", { author: "Clarice Lispector", withWhom: "Zé", late: true, addedAt: 1 }),
  item("Sem autor", { ownerId: "bia", houseId: "h1", lists: ["l1"], addedAt: 2 }),
];
const titles = (patch: object) => applyFilters(items, { ...NO_FILTERS, ...patch }).shown.map((i) => i.title);

test("busca por título, autor ou pessoa, sem ligar para acento e ordem das palavras", () => {
  expect(titles({ q: "secas ramos" })).toEqual(["Vidas Secas"]);
  expect(titles({ q: "AGUA" })).toEqual(["Água Viva"]);
  expect(titles({ q: "zé" })).toEqual(["Água Viva"]);
});

test("ordena e conta por situação dentro dos outros filtros", () => {
  expect(titles({})).toEqual(["Água Viva", "Sem autor", "Vidas Secas"]);
  expect(titles({ sort: "autor" })).toEqual(["Água Viva", "Vidas Secas", "Sem autor"]);
  expect(titles({ sort: "recentes" })).toEqual(["Vidas Secas", "Sem autor", "Água Viva"]);
  expect(titles({ genre: "Romance", theme: "Família" })).toEqual(["Vidas Secas"]);
  expect(titles({ genre: "Romance", theme: "Amor" })).toEqual([]);
  expect(titles({ house: "h1" })).toEqual(["Sem autor"]);
  expect(titles({ list: "l1" })).toEqual(["Sem autor"]);
  expect(applyFilters(items, { ...NO_FILTERS, owner: "ana", status: "atrasados" })).toMatchObject({
    shown: [{ title: "Água Viva" }],
    counts: { todos: 2, casa: 1, fora: 1, atrasados: 1 },
  });
});

test("endereço guarda só o que mudou e ignora valor inválido", () => {
  const filters = { ...NO_FILTERS, status: "fora", author: "Jorge Amado" } as const;
  expect(readFilters(new URLSearchParams(writeFilters(filters)))).toEqual(filters);
  expect(writeFilters(NO_FILTERS)).toBe("");
  expect(readFilters(new URLSearchParams("status=toString&sort=x"))).toEqual(NO_FILTERS);
});

test("separa por casa na ordem das casas, com a obra repetida em cada uma", () => {
  const all = [item("Iracema", { houseId: "h2" }), item("Iracema", { id: "x", houseId: "h1" }), item("Iracema", { id: "y", houseId: "h1" }), item("Solto"), item("De fora", { houseId: "h9" })];
  const houses = [{ id: "h1", name: "Minha" }, { id: "h3", name: "Vazia" }, { id: "h2", name: "Outra" }];
  expect(groupHouses(all, houses).map((h) => [h.name, h.works.map((w) => `${w.title} ${w.copies}`)])).toEqual([
    ["Minha", ["Iracema 2"]],
    ["Outra", ["Iracema 1"]],
    ["Outros livros", ["Solto 1", "De fora 1"]],
  ]);
});

test("lembra no endereço quantos livros abrir em cada casa", () => {
  const opened = { h1: 36, h2: 60 };
  expect(readOpened(new URLSearchParams(`mais=${writeOpened(opened)}`))).toEqual(opened);
  expect(readOpened(new URLSearchParams("mais=h1.x,h2,h3.-4"))).toEqual({});
  expect(readOpened(new URLSearchParams())).toEqual({});
});
