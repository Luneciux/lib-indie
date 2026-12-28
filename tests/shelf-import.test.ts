import { expect, test } from "vitest";
import { parseShelf, SHELF_PROMPT } from "@/lib/shelf-import";

const dom = { title: "Dom Casmurro", author: "Machado de Assis", sure: true };

test("lê o JSON puro, em bloco de código e com conversa em volta", () => {
  const json = '[{"titulo": "Dom Casmurro", "autor": "Machado de Assis", "certeza": true}]';
  for (const answer of [json, "```json\n" + json + "\n```", `Claro! Aqui está [sua lista]:\n${json}\nQuer mais algo?`, `{"livros": ${json}}`])
    expect(parseShelf(answer)).toEqual([dom]);
});

test("aceita aspas curvas, campos em inglês e campos faltando", () => {
  expect(parseShelf("[{“titulo”: “Dom Casmurro”, “autor”: “Machado de Assis”}]")).toEqual([dom]);
  expect(parseShelf('[{"title": "Dom Casmurro", "author": "Machado de Assis"}]')).toEqual([dom]);
  expect(parseShelf('[{"titulo": "X", "autor": null, "certeza": false}, {"autor": "sem título"}]')).toEqual([
    { title: "X", author: "", sure: false },
  ]);
});

test("aspas curvas dentro de um título válido são mantidas", () => {
  expect(parseShelf('[{"titulo": "O “novo” mundo"}]')[0]!.title).toBe("O “novo” mundo");
});

test("explica o que deu errado", () => {
  expect(() => parseShelf("Não consigo ver a foto.")).toThrow("Não achei a lista");
  expect(() => parseShelf('[{"titulo": "A"}, {"titulo": "B')).toThrow("cortada");
  expect(() => parseShelf('[{"nome": "A"}]')).toThrow("sem os títulos");
  expect(() => parseShelf(JSON.stringify(Array(201).fill({ titulo: "A" })))).toThrow("no máximo 200");
  expect(parseShelf("```json\n[]\n```")).toEqual([]);
});

test("o exemplo do próprio prompt é importável", () => {
  expect(parseShelf(SHELF_PROMPT.split("Regras:")[0]!)).toHaveLength(2);
});
