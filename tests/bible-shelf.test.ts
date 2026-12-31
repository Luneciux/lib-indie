import { expect, test } from "vitest";
import { biblicalBooksIn, relatedBooks } from "@/lib/bible-shelf";

const of = (title: string, genre = "Religião") => biblicalBooksIn({ title, genre, themes: [] });

test("acha o livro da Bíblia pelo título", () => {
  expect(of("Gênesis")).toEqual(["gn"]);
  expect(of("Jonas: Navegando em um mundo caído")).toEqual(["jn"]);
  expect(of("Comentário de Romanos", "")).toEqual(["rm"]);
  expect(of("A mensagem de Atos", "")).toEqual(["at"]);
  expect(of("Jó: a sabedoria da cruz")).toEqual(["jo"]);
  expect(of("Salmo 23")).toEqual(["sl"]);
  expect(of("GÊNESIS E ÊXODO")).toEqual(["gn", "ex"]);
});

test("separa os livros com número", () => {
  expect(of("1 Coríntios")).toEqual(["1co"]);
  expect(of("II Timóteo e Tito")).toEqual(["2tm", "tt"]);
  expect(of("1 e 2 Samuel")).toEqual(["1sm", "2sm"]);
  expect(of("Samuel")).toEqual(["1sm", "2sm"]);
  expect(of("O Evangelho de João", "")).toEqual(["joao"]);
  expect(of("1, 2 e 3 João")).toEqual(["1jo", "2jo", "3jo"]);
});

test("não confunde com gente nem com romance", () => {
  expect(of("João e o pé de feijão", "Infantojuvenil")).toEqual([]);
  expect(of("Apocalipse Z", "Terror")).toEqual([]);
  expect(of("Daniel", "")).toEqual([]);
  expect(of("João Calvino e a Reforma")).toEqual([]);
  expect(of("São João da Cruz")).toEqual([]);
  expect(of("Bíblia de Estudo de Genebra")).toEqual([]);
  expect(of("O jogo da vida")).toEqual([]);
});

test("conhece os conjuntos", () => {
  expect(of("Os profetas menores", "")).toContain("jn");
  expect(of("O profeta pródigo", "")).toEqual(["jn"]);
  expect(of("Pentateuco", "")).toEqual(["gn", "ex", "lv", "nm", "dt"]);
});

test("cada obra aparece uma vez, com a minha cópia na frente", () => {
  const book = (id: string, title: string, isMine: boolean, ownerName: string) => ({ id, title, author: "Autor", coverUrl: null, genre: "Religião", themes: [], isMine, ownerName });
  const got = relatedBooks([book("a", "Jonas", false, "Bia"), book("b", "Jonas", true, "Eu"), book("c", "Estudo sobre Jonas", false, "Bia")]);
  expect(got.jn!.map((b) => [b.id, b.owner])).toEqual([["b", null], ["c", "Bia"]]);
  expect(relatedBooks([book("d", "Dom Casmurro", true, "Eu")])).toEqual({});
});
