import { expect, test } from "vitest";
import { bookOfCover, copiesOf, parseCovers } from "@/lib/cover-match";

test("lê a resposta pela numeração das fotos e ignora o que não serve", () => {
  const answer = '```json\n{"capas": [{"numero": 3, "titulo": "Duna", "autor": "Frank Herbert"}, {"numero": 1, "titulo": " "}, {"numero": 9, "titulo": "X"}, null]}\n```';
  expect(parseCovers(answer, 3)).toEqual([null, null, { title: "Duna", author: "Frank Herbert" }]);
  expect(parseCovers("não sei", 2)).toEqual([null, null]);
});

test("a capa entra em todos os exemplares do livro certo, e na dúvida só vira palpite", () => {
  const book = (id: string, title: string, author: string) => ({ id, title, author });
  const books = [
    book("1", "A Anatomia de um Luto", "C. S. Lewis"),
    book("2", "Duna", "Frank Herbert"),
    book("3", "Duna", "Frank Herbert"),
    book("4", "Poemas", "Ana Lima"),
  ];
  const match = (title: string, author: string) => {
    const found = bookOfCover({ title, author }, books);
    return found && [found.sure, ...copiesOf(found.book, books).map((b) => b.id)];
  };
  expect(match("Anatomia de um luto", "C.S. Lewis")).toEqual([true, "1"]);
  expect(match("DUNA", "Frank Herbert")).toEqual([true, "2", "3"]);
  expect(match("Poemas", "Rui Melo")).toBeNull();
  // Pode ser o subtítulo ou outro livro da série: a pessoa confirma.
  expect(match("Duna: Messias", "Frank Herbert")).toEqual([false, "2", "3"]);
  expect(bookOfCover(null, books)).toBeNull();
});
