import { expect, test } from "vitest";
import { previous, walk, type Stop } from "@/lib/trail";

const go = (...urls: string[]) => urls.reduce<Stop[]>((trail, url) => walk(trail, { path: url.split("?")[0]!, url }), []);
const back = (...urls: string[]) => previous(go(...urls))?.url;

test("a seta volta para a tela de onde a pessoa veio, com os filtros dela", () => {
  expect(back("/", "/buscar?q=a", "/buscar?q=amor", "/livro/1")).toBe("/buscar?q=amor");
  expect(back("/buscar", "/livro/1", "/livro/2")).toBe("/livro/1");
  // Voltou para o livro 1: a próxima seta não fica indo e vindo.
  expect(back("/buscar", "/livro/1", "/livro/2", "/livro/1")).toBe("/buscar");
  expect(back("/livro/1")).toBeUndefined();
});

test("a seta não volta para telas de passagem", () => {
  expect(back("/", "/livro/1/avaliar", "/livro/1")).toBe("/");
  expect(back("/entrar", "/livro/1")).toBeUndefined();
  expect(back("/buscar", "/livro/1", "/livro/1/avaliar")).toBe("/livro/1");
  expect(back("/buscar", "/livro/1", "/ler/1", "/livro/1")).toBe("/buscar");
});
