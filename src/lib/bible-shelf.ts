// Que livros da estante falam do que a pessoa está lendo na Bíblia. Sai da lista de bible-links.ts, da pesquisa dos livros novos ou, fora delas, do título, do gênero e do tema.
import { BIBLE, isBible } from "./bible";
import { linksOf, type Link } from "./bible-links";
import type { Related } from "./bible-related";
import { groupWorks } from "./title";

type Shelved = { id: string; title: string; author: string; coverUrl: string | null; genre: string; themes: string[]; isMine: boolean; ownerName: string };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Conjuntos que o título costuma citar no lugar do livro. */
const GROUPS: [RegExp, string][] = [
  [/\bpentateuco\b|\blivros de moises\b/, "gn ex lv nm dt"],
  [/\bdez mandamentos\b/, "ex dt"],
  [/\bprofetas menores\b/, "os jl am ob jn mq na hc sf ag zc ml"],
  [/\bprofetas maiores\b/, "is jr lm ez dn"],
  [/\b(quatro|os) evangelhos\b|\bevangelhos sinoticos\b/, "mt mc lc joao"],
  [/\bsermao d[ao] mont(e|anha)\b|\bbem[- ]aventurancas\b/, "mt"],
  [/\bcartas (de paulo|paulinas)\b|\bepistolas (de paulo|paulinas)\b/, "rm 1co 2co gl ef fp cl 1ts 2ts 1tm 2tm tt fm"],
  [/\b(cartas|epistolas) pastorais\b/, "1tm 2tm tt"],
  // Tratam de um trecho sem dizer o nome dele no título.
  [/\bo profeta prodigo\b/, "jn"],
  [/\bo deus prodigo\b|\bfilho prodigo\b/, "lc"],
];
/** O título já diz que é sobre a Bíblia. */
const CUE = /\b(biblia|biblic[oa]s?|comentario|evangelho|epistola|cartas? (de|a|aos|as)|livro de|profetas?|sermo(es|es em)|estudos? (em|sobre|no livro)|exposicao|expositivos?|mensagem de|devocional|apostolo)\b/;

/** Os nomes que o título pode trazer. Os numerados (1 Samuel, 2 Samuel) andam juntos, a não ser que o título diga qual. */
const NAMES = BIBLE.filter((b) => b.part !== "deutero").map((b) => {
  const [, number, name] = fold(b.name).match(/^(\d )?(.*)$/)!;
  return { id: b.id, number: number?.trim(), names: { sl: ["salmos", "salmo"], ct: ["canticos", "cantico dos canticos", "cantares"], at: ["atos"], hb: ["hebreus"] }[b.id] ?? [name!] };
});
const ROMAN: Record<string, string> = { i: "1", ii: "2", iii: "3" };

export function biblicalBooksIn({ title, genre, themes }: Pick<Shelved, "title" | "genre" | "themes">): string[] {
  const text = fold(title);
  if (isBible(title)) return [];
  const religious = genre === "Religião" || themes.includes("Fé") || CUE.test(text);
  const found = new Set(GROUPS.flatMap(([rule, ids]) => (rule.test(text) ? ids.split(" ") : [])));
  // "Daniel", "João" e "Apocalipse" também são nome de gente e de romance: sem sinal de fé, não valem.
  if (!religious) return [...found];
  // Tirar o acento não muda o tamanho do texto composto, então a posição serve para olhar as maiúsculas.
  const original = title.normalize("NFC");
  for (const { id, number, names } of NAMES)
    for (const name of names)
      for (const m of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "gu"))) {
        // "João Calvino" e "João da Cruz" são pessoas.
        const after = original.slice(m.index + name.length);
        if (/^ (d[aeo]s? )?\p{Lu}\p{Ll}/u.test(after) && !/^ (E|Em|Para|Por|Um|Uma|O|A|Os|As|Vol|Volume|Cap[ií]tulos?) /u.test(`${after} `)) continue;
        // Jó não é João abreviado, e "jo" sem acento é outra coisa.
        if (id === "jo" && !/jó/i.test(original.slice(m.index, m.index + 2))) continue;
        if (number) {
          const before = text.slice(0, m.index).match(/((?:\d|i{1,3})(?:\s*(?:,|e|&|-|a)\s*(?:\d|i{1,3}))*)[ªa]?\s*$/)?.[1];
          const said = before?.match(/\d|i{1,3}/g)?.map((n) => ROMAN[n] ?? n);
          if (said && !said.includes(number)) continue;
          // As cartas de João são sempre numeradas. Sem número, é o evangelho.
          if (name === "joao" && !said) continue;
        } else if (id === "joao" && /(\d|\bi{1,3})\s*$/.test(text.slice(0, m.index))) continue;
        found.add(id);
      }
  return [...found];
}

/** O que a pesquisa dos livros novos achou para uma obra (bible-research.ts). */
export type Researched = (work: { title: string; author: string }) => Link[] | null;

/** Os livros da Bíblia de que esta obra fala. Os que ela trata direto vêm primeiro. */
export const bibleLinks = (b: Pick<Shelved, "title" | "author" | "genre" | "themes">, researched?: Researched): Link[] => linksOf(b) ?? researched?.(b) ?? biblicalBooksIn(b).map((book) => ({ book, direct: true }));

/** Para cada livro da Bíblia, os da estante que falam dele. Cada obra aparece uma vez. */
export function relatedBooks(shelf: Shelved[], researched?: Researched): Record<string, Related[]> {
  const related: Record<string, Related[]> = {};
  for (const copies of groupWorks(shelf)) {
    const b = copies.find((c) => c.isMine) ?? copies[0]!;
    const cover = b.coverUrl ?? copies.find((c) => c.coverUrl)?.coverUrl ?? null;
    for (const { book, chapters, direct } of bibleLinks(b, researched))
      (related[book] ??= []).push({ id: b.id, title: b.title, author: b.author, coverUrl: cover, owner: b.isMine ? null : b.ownerName, chapters, direct });
  }
  return related;
}
