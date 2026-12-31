// Converte o texto da Bíblia Livre para o leitor do app. Só precisa rodar de novo se o texto mudar:
//   baixe https://ebible.org/Scriptures/porbr2018_usfm.zip, abra em uma pasta e rode
//   node scripts/biblia-livre.mjs <pasta>
// Texto: Bíblia Livre, © 2018 Diego Santos, Mario Sérgio e Marco Teles, Creative Commons Atribuição 3.0 Brasil.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stopsIn } from "../src/lib/bible-verses.ts";

// Na ordem dos arquivos, que é a mesma do app.
const IDS =
  "gn ex lv nm dt js jz rt 1sm 2sm 1rs 2rs 1cr 2cr ed ne et jo sl pv ec ct is jr lm ez dn os jl am ob jn mq na hc sf ag zc ml mt mc lc joao at rm 1co 2co gl ef fp cl 1ts 2ts 1tm 2tm tt fm hb tg 1pe 2pe 1jo 2jo 3jo jd ap".split(" ");
/** Estes versículos vêm juntos no texto original. */
const JOINED = { "mc 5.18": "18-19" };

const from = process.argv[2];
const to = new URL("../public/textos/biblia-livre/", import.meta.url);
const files = readdirSync(from).filter((f) => f.endsWith(".usfm")).sort();
if (files.length !== IDS.length) throw new Error(`Eram ${IDS.length} livros, vieram ${files.length}.`);
mkdirSync(to, { recursive: true });

const tidy = (s) => s.replace(/\\add\*?/g, "*").replace(/\\[a-z]+[0-9]*\*?/g, "").replace(/\s+/g, " ").replace(/\* ([^*]*?) ?\*/g, "*$1*").replace(/ ([,.;:?!)”’])/g, "$1").trim();

/** O texto, com *palavras que os tradutores puseram* e ^ onde há uma nota, e as notas. */
function verse(raw) {
  const notes = [];
  const text = raw
    .replace(/\\f \+ (.*?)\\f\*/g, (_, note) => {
      const clean = note.replace(/\\fr \S+ ?/, "").replace(/\\fk (.*?)(?=\\ft)/, (_, k) => `${k.trim()}: `);
      notes.push(tidy(clean).replaceAll("*", ""));
      return "^";
    })
    .replace(/\\rq (.*?)\\rq\*/g, (_, where) => {
      notes.push(where.trim());
      return "^";
    });
  const clean = tidy(text).replace(/ +\^/g, "^");
  return notes.length ? [clean, ...notes] : clean;
}

let verses = 0;
files.forEach((file, i) => {
  const id = IDS[i];
  const chapters = readFileSync(join(from, file), "utf8").split(/\\c /).slice(1).map((part, k) => {
    const title = part.match(/\\d (.*)/)?.[1];
    const found = [...part.matchAll(/\\v (\d+) ([\s\S]*?)(?=\\v |$)/g)].map(([, n, raw]) => ({ n: Number(n), v: verse(raw) }));
    verses += found.length;
    const starts = new Set([1, ...stopsIn(id, k + 1).map((v) => v + 1)]);
    return {
      ...(title && { title: tidy(title).replaceAll("*", "") }),
      // Número, texto e se abre parágrafo. Os parágrafos são os do app: o original traz o capítulo em um bloco só.
      verses: found.map(({ n, v }) => [JOINED[`${id} ${k + 1}.${n}`] ?? n, v, ...(starts.has(n) ? [1] : [])]),
    };
  });
  writeFileSync(new URL(`${id}.json`, to), JSON.stringify(chapters));
});
console.log(`${files.length} livros, ${verses} versículos.`);
