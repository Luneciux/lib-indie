// De que livros da Bíblia cada obra trata, quando o título não conta. Pesquisado por uma IA de fora, a pedido do Josué, e revisado aqui.
import { BIBLE } from "./bible";
import { sameAuthor, titleKey } from "./title";

/** chapters: só estes capítulos. Sem eles, o livro da Bíblia inteiro. direct: a obra é sobre isso, e não só passa por lá. */
export type Link = { book: string; chapters?: [from: number, to: number][]; direct: boolean };

/** Título, autor, do que a obra trata, e as passagens em que ela se apoia. "ef 5-6" são os capítulos 5 e 6 de Efésios; "tg 1+4", o 1 e o 4. */
const LINKS: [title: string, author: string, direct: string, theme?: string][] = [
  ["A Mensagem de 2 Timóteo", "John Stott", "2tm"],
  ["No Coração de Romanos", "N. T. Wright", "rm 8", "rm"],
  ["Lendo Filipenses", "Antônio Carlos Costa", "fp"],
  ["Eclesiastes - Comentários Expositivos Hagnos", "Hernandes Dias Lopes", "ec"],
  ["Isto é Filtro Solar", "Emilio Garofalo Neto", "ec"],
  ["O profeta relutante", "Rick Rich Lusk Uri Brito", "jn"],
  ["Spurgeon e os salmos 1", "Charles Spurgeon", "sl"],
  ["Spurgeon e os salmos 2", "Charles Spurgeon", "sl"],
  ["João 3:16", "Max Lucado", "joao 3"],
  ["Finalmente Vivos", "John Piper", "joao 3", "ez 36"],
  ["Ego transformado", "Timothy Keller", "1co 3-4"],
  ["Os Sermões dos Maricas", "Yago Martins", "mt 28"],
  ["Contagem Regressiva", "Alejandro Bullón", "ap", "dn 7-12"],
  ["Surpreendido por Jesus", "Dane Ortlund", "mt, mc, lc, joao"],
  ["O Jesus que as Mulheres Viram", "Rebecca McLaughlin", "mt, mc, lc, joao"],
  ["Manso & Humilde", "Dane Ortlund", "mt 11", "hb 4-7, os 11, is 54-55"],
  ["Manso e Humilde", "Dane Ortlund", "mt 11", "hb 4-7, os 11, is 54-55"],
  ["A Busca do Jesus Histórico", "Albert Schweitzer", "mt, mc, lc"],
  // Eva, Sara, Raabe, Rute, Ana, Maria, Ana (a profetisa), a samaritana, Marta e Maria, Maria Madalena e Lídia.
  ["Doze Mulheres Extraordinariamente Comuns", "John MacArthur", "gn 2-3, gn 12-23, js 2, js 6, rt, 1sm 1-2, lc 1-2, lc 8, lc 10, joao 4, joao 11-12, joao 20, at 16"],
  ["O Evangelho Segundo os Apóstolos", "John MacArthur", "at, rm, gl, ef, tg"],
  ["O fator Melquisedeque", "Don Richardson", "gn 14, hb 7", "at 17, rm 1"],

  ["Penetrado pela Palavra", "John Piper", "", "sl 119, 2tm 3"],
  ["A Cruz de Cristo", "John Stott", "", "is 53, rm 3-5, gl 2-3, 2co 5, hb 9-10, mt 26-27, mc 14-15, lc 22-23, joao 18-19"],
  ["O Conhecimento de Deus", "J. I. Packer", "", "dn 11, sl"],
  ["O Conhecimento do Santo", "A. W. Tozer", "", "is 6, ex 3, sl, ap 4"],
  ["Como Deus é um e três ao mesmo tempo?", "Pedro Pamplona", "", "dt 6, mt 28, joao 14-16, 2co 13"],
  ["O Verdadeiro Evangelho", "Paul Washer", "", "rm, gl, 1co 15"],
  ["O Evangelho para a vida real", "Jerry Bridges", "", "rm, gl, ef 1-2"],
  ["Graça, Fé e Livre-Arbítrio", "Robert E. Picirilli", "", "rm 9-11, hb 6, hb 10, ef 1-2"],
  ["Firmes", "John Piper Justin Taylor", "", "hb, rm 8, joao 10, jd"],
  ["Totalmente pela Graça", "Charles H. Spurgeon", "", "ef 2, rm 3-5, tt 3"],
  ["Simplesmente Crente", "Michael Horton", "", "rm, gl, ef 1-2"],
  ["O peso da glória", "C. S. Lewis", "", "2co 4"],
  ["O assunto do Céu", "C. S. Lewis", "", "ap 21-22, 1co 15"],
  ["Os quatro amores", "C. S. Lewis", "", "1co 13, 1jo 4"],
  ["A anatomia de um luto", "C. S. Lewis", "", "jo"],
  ["O Deus esquecido", "Francis Chan", "", "joao 14-16, at 1-2, rm 8, gl 5"],
  ["O poderoso Espírito Santo", "Fuchsia Pickett", "", "joao 14-16, at 1-2, 1co 12-14"],
  ["Em Honra ao Espírito Santo", "Cash Luna", "", "joao 14-16, at 1-2, 1co 12"],
  ["Cosmos, Criador e o Destino Humano", "Dave Hunt", "", "gn 1-3, sl 19, rm 1"],
  ["Somos a Imagem de Deus em Nós", "Douglas Gonçalves", "", "gn 1, rm 8"],

  ["O custo do discipulado", "Jonas Madureira", "", "lc 9, lc 14, mt 16, mc 8"],
  ["O Deus que destrói sonhos", "Rodrigo Bibo", "", "lc 9"],
  ["Discipulado", "Mark Dever", "", "mt 28, 2tm 2, ef 4"],
  ["Multiplique", "Francis Chan Mark Beuving", "", "mt 28, at"],
  ["Ame o Seu Próximo", "Davi Lago", "", "lv 19, mt 22, lc 10"],
  ["Até que Sejamos Um", "Francis Chan", "", "joao 17, ef 4, 1co 12"],
  ["Até que Nada Mais Importe", "Luciano Subirá", "", "fp 3, mt 6"],
  ["Uma Vida Voltada para Deus", "John Piper", "", "rm 11, 1co 10"],
  ["Surpreendido pelo Temor", "Nathan Natha", "", "pv"],
  ["A pirâmide da sabedoria", "Brett McCracken", "", "pv, tg 1, tg 3"],
  ["Inteligência humilhada", "Jonas Madureira", "", "1co 1-2, rm 12, pv 1-3"],
  ["Liturgia do Ordinário", "Tish H. Warren", "", "1co 10"],
  ["Oração da Noite", "Tish H. Warren", "", "jo, sl"],
  ["Sofrimento", "Charles H. Spurgeon", "", "jo, sl, 2co 12, 1pe"],
  ["Invisível", "Sara Hagerty", "", "mt 6, sl 139, lc 10"],
  ["Só a Graça", "Lilika Albuquerque", "", "2co 12, ef 2"],
  ["Para a Glória de Deus", "Júlia Cardoso", "", "1co 10, rm 11"],
  ["Ira: Acalme o Seu Coração", "Robert D. Jones", "", "tg 1+4, ef 4, pv 14-15"],
  ["Kriptonita", "John Bevere", "", "1co 10, ex 20, jz 13-16"],
  ["Como Integrar Fé & Trabalho", "Timothy Keller", "", "gn 1-3, ec, cl 3"],
  ["Chamados para criar", "Jordan Raynor", "", "gn 1-2, ex 31, mt 25"],
  ["Evangelismo Puro e Simples", "Randy Newman", "", "at 17"],
  ["Louvor", "D. A. Carson Timothy Keller Kent Hughes Mark Ashton", "", "sl, joao 4, hb 12, ap 4-5"],
  ["Dízimos e Ofertas", "Adílio Éder Dantas de Lima Carlos Alberto Bezerra", "", "ml 3, 2co 8-9, gn 14"],
  ["Minhas Últimas Palavras", "Billy Graham", "", "2tm 4"],

  ["Nove marcas de uma Igreja saudável", "Mark Dever", "", "1tm, tt, 2tm, at 2, ef 4, 1co 5"],
  ["Teologia pastoral", "Martin Bucer", "", "ez 34, joao 21, at 20, 1tm, 2tm, tt, 1pe 5"],
  ["O Pastor e o Aconselhamento", "Jeremy Pierre Deepak Reju", "", "1ts 5"],
  ["A Jornada Excelente", "Pedro Pamplona", "", "1tm 3, 2tm, tt 1"],
  ["Zelo sem Burnout", "Christopher Ash", "", "gn 2, mc 6, 2co 4, sl 127"],
  ["Pastoreando as Crianças Desta Geração", "Claudia Guimarães", "", "dt 6, pv 22, mc 10"],
  ["Pastoreando o Coração do Líder de Crianças", "Rawderson Rangel", "", "1tm 4, pv 4"],

  ['Quando Pecadores Dizem "Sim"', "Dave Harvey", "", "ef 5, gn 2-3, 1co 13"],
  ["Família Centrada no Evangelho", "Robert W. Kellemen", "", "ef 5-6, dt 6, cl 3"],
  ["Pastores da Família", "Voddie Baucham", "", "dt 6, ef 5-6, 1tm 3"],
  ["Ele diz, ela diz", "Larry Devi Titus", "", "ef 5, 1pe 3"],
  ["Antes de Dizer Sim", "Jaime Kemp", "", "gn 2, 1co 13, ef 5"],
  ["Fogo no parquinho", "Yago Martins", "", "ct, 1co 7, 1ts 4"],
  ["Tire Suas Dúvidas Sem Tirar a Roupa", "Nelson Junior Angela Cristina", "", "ct, 1co 6-7, 1ts 4"],
  ["Enquanto a fila não anda", "Luca Martini", "", "1co 7"],
  ["Eva no Exílio", "Rebekah Merkle", "", "gn 1-3, pv 31, tt 2"],
  ["O Grito de Eva", "Marília de Camargo César", "", "gn 1-3, ef 5"],
  ["Feminilidade distorcida", "Jen Oshman", "", "gn 1-3, tt 2"],
  ["Feminilidade radical", "Carolyn McCulley", "", "gn 1-2, pv 31, tt 2"],
  ["Mulheres Que Caminham Juntas", "Claudia Lotti Renata Cavalcanti", "", "tt 2, rt, hb 10"],

  ["História do Cristianismo", "Bruce L. Shelley", "", "at"],
  ["Heróis da Fé", "Orlando Boyer", "", "hb 11"],
  ["Mártires Cristãs", "Ruth Salviano Almeida", "", "at 7, ap 2"],
  ["Religião do Bolsonarismo", "Yago Martins", "", "ex 20, mt 22, rm 13"],

  ["O Peregrino", "John Bunyan", "", "hb 11, ef 6, ap 21-22"],
  ["A peregrina", "John Bunyan", "", "hb 11"],
  ["Guerra Santa", "John Bunyan", "", "ef 6, gn 3, rm 7"],
  ["O Sobrinho do Mago", "C. S. Lewis", "", "gn 1-3"],
  ["O Leão, a Feiticeira e o Guarda-roupa", "C. S. Lewis", "", "is 53, mt 27-28, mc 15-16, lc 23-24, joao 19-20"],
  ["A Última Batalha", "C. S. Lewis", "", "ap 19-22"],
  ["Cartas de um diabo a seu aprendiz", "C. S. Lewis", "", "ef 6, 1pe 5"],
  ["O grande divórcio", "C. S. Lewis", "", "lc 16, ap 21-22"],
  ["Em seus passos: O que faria Jesus?", "Charles M. Sheldon", "", "1pe 2"],
  ["O Mártir das Catacumbas", "Desconhecido", "", "hb 11"],
  ["O menino que queria ser Deus", "Yago Martins", "", "jo"],
];

/** "ef 5-6, tg 1+4" vira um trecho por livro, na ordem em que aparecem. */
export function readLinks(spec: string, direct: boolean): Link[] {
  const links: Link[] = [];
  for (const part of spec.split(",").map((p) => p.trim()).filter(Boolean)) {
    const [book, where] = part.split(" ") as [string, string?];
    const chapters = where?.split("+").map((run): [number, number] => {
      const [from, to] = run.split("-").map(Number) as [number, number?];
      return [from, to ?? from];
    });
    const same = links.find((l) => l.book === book);
    if (same && chapters) (same.chapters ??= []).push(...chapters);
    else links.push({ book, chapters, direct });
  }
  return links;
}

/** O que está errado em "ef 5-6, tg 1+4": sigla que não existe, capítulo que o livro não tem. Vazio quando está tudo certo. */
export function wrongIn(spec: string): string[] {
  const parts = spec.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.filter((part) => {
    const [, id, where] = part.match(/^([a-z0-9]+)(?: (\d{1,3}(?:-\d{1,3})?(?:\+\d{1,3}(?:-\d{1,3})?)*))?$/) ?? [];
    // O leitor só tem os 66.
    const known = BIBLE.find((b) => b.id === id && b.part !== "deutero");
    if (!known) return true;
    return Boolean(where?.split("+").some((run) => {
      const [from, to = from] = run.split("-").map(Number) as [number, number?];
      return from < 1 || to < from || to > known.chapters;
    }));
  });
}

const byTitle = new Map(LINKS.map(([title, author, direct, theme = ""]) => [titleKey(title), { author, links: [...readLinks(direct, true), ...readLinks(theme, false)] }]));
export const KNOWN = [...byTitle.values()];

/** O subtítulo e o nome da coleção mudam de uma edição para outra: vale o título inteiro ou uma das partes. O autor tem de bater, porque há títulos comuns, como "Discipulado". */
export function linksOf({ title, author }: { title: string; author: string }): Link[] | null {
  for (const name of [title, ...title.split(/:\s|\s[-–—]\s|[()]/)]) {
    const known = byTitle.get(titleKey(name));
    if (known && titleKey(author) && sameAuthor(author, known.author)) return known.links;
  }
  return null;
}
