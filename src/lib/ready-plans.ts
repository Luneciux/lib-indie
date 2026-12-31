// Os planos prontos da Bíblia, para escolher na tela. O que cada um lê está em bible-ready.ts, que é só do servidor.

export type ReadyId = "365" | "mcheyne" | "redentivo" | "generos" | "5x5x5" | "horner";

/** Os dois jeitos de ler a Bíblia toda. Não têm leitura própria: são os livros todos, em uma ordem. */
export type ClassicId = "cronologica" | "inteira";
export type RouteId = ReadyId | ClassicId;

export type ReadyPlan<Id extends RouteId = ReadyId> = {
  id: Id;
  name: string;
  /** O que ele é, em uma frase. */
  about: string;
  /** Quanto se lê, para o resumo e a lista. Sem isto, depende do prazo. */
  pace?: string;
  /** Quantas leituras o plano tem, quando o prazo sai delas: uma por dia. */
  days?: number;
  /** Dias da semana de sempre. Com "fixed", não dá para mudar. */
  weekdays?: number[];
  fixed?: boolean;
  /** As listas recomeçam, então não faz sentido pular o que já foi lido. */
  loops?: boolean;
};

export const READY: ReadyPlan[] = [
  { id: "365", name: "Bíblia 365", pace: "4 trechos por dia", about: "Todo dia um trecho do Antigo Testamento, um do Novo, um salmo e uns versículos de Provérbios. Os Salmos passam duas vezes." },
  { id: "mcheyne", name: "M'Cheyne", pace: "4 leituras por dia", about: "O plano de 1842 do pastor escocês Robert Murray M'Cheyne. O Novo Testamento e os Salmos duas vezes, e o resto do Antigo uma: duas leituras em família e duas a sós." },
  { id: "redentivo", name: "História da redenção", days: 121, about: "Só os capítulos principais, da criação à nova criação, com o Antigo e o Novo lado a lado. Para ver o fio da história antes de ler tudo." },
  { id: "generos", name: "Um gênero por dia", pace: "1 gênero por dia", weekdays: [0, 1, 2, 3, 4, 5, 6], fixed: true, about: "A Bíblia toda, com um assunto para cada dia: cartas no domingo, depois Lei, história, Salmos, poesia, profecia, e Evangelhos e Atos no sábado." },
  { id: "5x5x5", name: "5x5x5", weekdays: [1, 2, 3, 4, 5], days: 260, about: "O Novo Testamento em um ano, um capítulo por dia, de segunda a sexta. O fim de semana fica livre." },
  { id: "horner", name: "Horner", pace: "10 capítulos por dia", loops: true, about: "Dez capítulos por dia, um de cada parte da Bíblia. Quando uma parte acaba, ela recomeça. É o mais puxado, cerca de uma hora por dia." },
];

export const CLASSIC: ReadyPlan<ClassicId>[] = [
  { id: "cronologica", name: "Leitura cronológica", about: "A Bíblia toda na ordem em que as coisas aconteceram, passando de um livro para outro. Vem com o mapa da história." },
  { id: "inteira", name: "Bíblia toda", about: "Do Gênesis ao Apocalipse, um livro depois do outro." },
];
/** Tudo o que se escolhe com um toque ao criar um plano. */
export const CHOICES: ReadyPlan<RouteId>[] = [...CLASSIC, ...READY];

export const readyPlan = (id: string | null | undefined) => READY.find((p) => p.id === id);
