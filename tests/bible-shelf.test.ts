import { expect, test } from "vitest";
import { BIBLE } from "@/lib/bible";
import { KNOWN, linksOf } from "@/lib/bible-links";
import { relatedTo } from "@/lib/bible-related";
import { placeName } from "@/components/bible-links";
import { bibleLinks, biblicalBooksIn, relatedBooks } from "@/lib/bible-shelf";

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
  expect(relatedTo(got.jn, [1]).map((b) => [b.id, b.owner])).toEqual([["b", null], ["c", "Bia"]]);
  expect(relatedBooks([book("d", "Dom Casmurro", true, "Eu")])).toEqual({});
});

const shelved = (id: string, title: string, author: string, isMine = true) => ({ id, title, author, coverUrl: null, genre: "Religião", themes: [], isMine, ownerName: "Bia" });

test("reconhece a obra cujo título não diz de que livro trata", () => {
  const books = (title: string, author: string) => linksOf({ title, author })?.map((l) => l.book);
  expect(books("O profeta relutante", "Rick Lusk e Uri Brito")).toEqual(["jn"]);
  expect(books("O Profeta Relutante: O evangelho segundo Jonas", "Rich Lusk")).toEqual(["jn"]);
  expect(books("As Crônicas de Nárnia: A Última Batalha", "C.S. Lewis")).toEqual(["ap"]);
  // Título comum só vale com o autor certo.
  expect(books("Discipulado", "Dietrich Bonhoeffer")).toBeUndefined();
  expect(books("Discipulado", "")).toBeUndefined();
});

test("a lista de obras só cita capítulos que existem", () => {
  const chapters = new Map(BIBLE.map((b) => [b.id, b.chapters]));
  const wrong = KNOWN.flatMap((k) => k.links).filter((l) => !chapters.has(l.book) || l.chapters?.some(([a, b]) => !(a >= 1 && a <= b && b <= chapters.get(l.book)!)));
  expect(wrong).toEqual([]);
});

test("mostra o que serve para o capítulo, do mais certeiro ao mais geral", () => {
  const { joao } = relatedBooks([
    shelved("temor", "Surpreendido por Jesus", "Dane Ortlund"),
    shelved("um", "Até que Sejamos Um", "Francis Chan"),
    shelved("316", "João 3:16", "Max Lucado"),
    shelved("vivos", "Finalmente Vivos", "John Piper", false),
  ]);
  const at = (chapter: number) => relatedTo(joao, [chapter]).map((b) => b.id);
  expect(at(3)).toEqual(["316", "vivos", "temor"]);
  expect(at(17)).toEqual(["um", "temor", "316", "vivos"]);
  expect(at(5)).toEqual(["temor", "316", "vivos"]);
});

test("a página do livro diz com que parte da Bíblia ele se relaciona", () => {
  const places = (title: string, author: string, genre = "Religião") => bibleLinks({ title, author, genre, themes: [] }).map(placeName);
  expect(places("O profeta relutante", "Rich Lusk")).toEqual(["Jonas"]);
  expect(places("Manso e Humilde", "Dane Ortlund")).toEqual(["Mateus 11", "Hebreus 4 a 7", "Oseias 11", "Isaías 54 e 55"]);
  expect(places("Ira: Acalme o Seu Coração", "Robert D. Jones")[0]).toBe("Tiago 1 e 4");
  expect(places("Estudo sobre Jonas", "Alguém")).toEqual(["Jonas"]);
  expect(places("Dom Casmurro", "Machado de Assis", "Clássicos")).toEqual([]);
});
