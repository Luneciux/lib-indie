import { addDays } from "./dates";
import { TODOS, type TodoBadge } from "./todo-badges";

// As badges saem dos números de leitura, sem nada guardado: quem já leu ganha na hora.

export type ReadingStats = {
  /** Dias seguidos até hoje. Quem ainda não leu hoje não perdeu a sequência. */
  streak: number;
  best: number;
  days: number;
  minutes: number;
  pages: number;
  blocks: number;
  early: number;
  late: number;
  books: number;
  reviews: number;
  essays: number;
  genres: number;
  challenges: number;
  /** Dias em que alguma meta foi batida. */
  goals: number;
  chapters: number;
  /** Disputas encerradas em que ficou em primeiro. */
  wins: number;
  points: number;
  /** Acertos em todos os quizzes. */
  right: number;
  /** Quizzes sem nenhum erro. */
  perfect: number;
  /** Livros platinados. */
  platinum: number;
  /** Minutos lidos no dia em que mais leu. */
  longest: number;
  /** Livros diferentes no mesmo dia. */
  juggled: number;
  /** Fins de semana com leitura no sábado e no domingo. */
  weekends: number;
  /** Voltas depois de uma semana ou mais sem ler. */
  returns: number;
  lunches: number;
  /** Check-ins com recado. */
  notes: number;
  months: number;
  /** Datas de FEASTS em que leu, de qualquer ano. */
  feasts: number;
  /** Livros lidos em até três dias. */
  fast: number;
  /** Livros com HEAVY páginas ou mais. */
  heavy: number;
  /** Livros lidos do autor preferido. */
  sameAuthor: number;
  /** Séries, boxes e coleções lidos por inteiro. */
  sagas: number;
  /** Notas 10 dadas. */
  tens: number;
  /** Notas 4 ou menos dadas. */
  harsh: number;
  lent: number;
  /** Livros dos outros devolvidos no prazo. */
  returned: number;
  /** Semanas lidas de segunda a domingo. */
  fullWeeks: number;
  /** Dias lidos no mês em que mais leu. */
  bestMonth: number;
  mondays: number;
  /** Check-ins de sexta e sábado à noite. */
  nightsIn: number;
  afternoons: number;
  /** Check-ins de madrugada. */
  sleepless: number;
  /** Check-ins de uma hora ou mais. */
  longSits: number;
  /** Check-ins de até dez minutos. */
  sips: number;
  /** Páginas lidas no dia em que mais leu. */
  mostPages: number;
  mostChapters: number;
  authors: number;
  /** Livros com LIGHT páginas ou menos. */
  slim: number;
  /** Livros que levaram dois meses ou mais. */
  slow: number;
  rereads: number;
  /** Livros terminados no melhor mês. */
  bestHarvest: number;
  longEssays: number;
  /** Notas de 5 a 7. */
  lukewarm: number;
  /** Livros próprios na estante. */
  shelf: number;
  wishes: number;
  /** Dias com leitura antes das 8h e depois das 20h. */
  dawnToDusk: number;
  /** Check-ins na hora do dia mais comum. */
  sameHour: number;
  monthsFinished: number;
  /** Dias com cem páginas ou mais. */
  bigDays: number;
  sameGenre: number;
  /** Letras diferentes no começo dos títulos lidos. */
  letters: number;
  /** Livros com seis palavras ou mais no título. */
  longTitles: number;
  /** Livros com número no título. */
  numbered: number;
  goalStreak: number;
  /** Horas no livro em que passou mais tempo. */
  oneBookHours: number;
  /** Notas diferentes que já deu. */
  scores: number;
  longNotes: number;
  /** Blocos no dia em que fez mais. */
  blocksInDay: number;
  wednesdays: number;
  /** Dias em que terminou dois livros ou mais. */
  doubles: number;
};

/** O que vale ponto. As metas pesam mais que o tamanho da leitura, para o nível servir para todo mundo. */
export const POINTS = { day: 10, goal: 20, chapter: 5, book: 50, /** Cada nível de cada badge. Só conta no nível da pessoa, nunca em uma disputa. */ badge: 15 };
export const pointsOf = (n: { days: number; goals: number; chapters: number; books: number }) =>
  n.days * POINTS.day + n.goals * POINTS.goal + n.chapters * POINTS.chapter + n.books * POINTS.book;

/** O nível sobe a cada 100, 200, 300 pontos a mais. */
export function levelOf(points: number) {
  let [level, from] = [1, 0];
  while (points >= from + level * 100) from += level++ * 100;
  return { level, from, to: from + level * 100 };
}

export const HEAVY = 500;
export const LIGHT = 150;

/** A medalha do nível conforme a pessoa sobe. */
export const STAGES = [
  { from: 1, id: "bronze", name: "Bronze" },
  { from: 3, id: "prata", name: "Prata" },
  { from: 6, id: "ouro", name: "Ouro" },
  { from: 10, id: "esmeralda", name: "Esmeralda" },
  { from: 15, id: "rubi", name: "Rubi" },
  { from: 20, id: "diamante", name: "Diamante" },
] as const;
export const stageOf = (level: number) => STAGES.findLast((s) => level >= s.from) ?? STAGES[0];

/** A sequência de agora e a maior de todas. */
export function streaks(days: string[], today: string) {
  const read = new Set(days);
  const back = (from: string) => {
    let n = 0;
    while (read.has(addDays(from, -n))) n++;
    return n;
  };
  const ends = [...read].filter((d) => !read.has(addDays(d, 1)));
  return { streak: back(read.has(today) ? today : addDays(today, -1)), best: Math.max(0, ...ends.map(back)) };
}

type Kind = { id: string; label: string; about: string; tone: string; icon: string; one: string; many: string; value: (s: ReadingStats) => number; tiers: [goal: number, name: string][]; /** Fala de empréstimo, que só a família vê. */ loans?: boolean; /** Fala da estante, que quem só está na mesma disputa não vê. */ shelf?: boolean };

export const BADGES: Kind[] = [
  {
    id: "sequencia", label: "Sequência", about: "Leia em dias seguidos", tone: "main", one: "dia", many: "dias",
    icon: "M12 3c1 4 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.7 1.2 2.5 2 2.5C12 9 10.5 6.5 12 3",
    value: (s) => s.best,
    tiers: [[3, "Faísca"], [7, "Semana cheia"], [14, "No embalo"], [30, "Mês inteiro"], [100, "Imparável"]],
  },
  {
    id: "metas", label: "Metas", about: "Bata a meta do dia de um livro", tone: "leaf", one: "dia", many: "dias",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M8 12.5l3 3 5-6",
    value: (s) => s.goals,
    tiers: [[1, "Meta batida"], [7, "Palavra cumprida"], [30, "Disciplina"], [100, "Relógio suíço"]],
  },
  {
    id: "livros", label: "Livros lidos", about: "Termine livros", tone: "sky", one: "livro", many: "livros",
    icon: "M4 5.5C7 4 10 4.5 12 6c2-1.5 5-2 8-.5v13c-3-1.5-6-1-8 .5-2-1.5-5-2-8-.5zM12 6v13",
    value: (s) => s.books,
    tiers: [[1, "Estreia"], [5, "Bom de leitura"], [10, "Devorador"], [25, "Traça de livro"], [50, "Biblioteca viva"], [100, "Lenda"]],
  },
  {
    id: "platina", label: "Platina", about: "Leia todos os capítulos da meta de um livro, passe no quiz de cada um e responda ao do livro", tone: "sky", one: "livro", many: "livros",
    icon: "M8 4h8l4 5-8 11L4 9zM4 9h16M9.5 9L12 20l2.5-11M8 4l1.5 5L12 4l2.5 5L16 4",
    value: (s) => s.platinum,
    tiers: [[1, "Platinado"], [3, "Coleção de platina"], [10, "Mestre da platina"], [25, "Platina eterna"]],
  },
  {
    id: "quiz", label: "Quiz", about: "Acerte perguntas nos quizzes dos livros e dos capítulos", tone: "pink", one: "acerto", many: "acertos",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5h.01",
    value: (s) => s.right,
    tiers: [[5, "Prestou atenção"], [25, "Boa memória"], [100, "Sabe de cor"], [500, "Enciclopédia"]],
  },
  {
    id: "gabarito", label: "Gabarito", about: "Acerte tudo em um quiz", tone: "yellow", one: "quiz", many: "quizzes",
    icon: "M6 4h12v17H6zM9 3h6v3H9zM9 13l2.2 2.2L15 11",
    value: (s) => s.perfect,
    tiers: [[1, "Gabaritou"], [10, "Leitura afiada"], [50, "Não passa nada"]],
  },
  {
    id: "tempo", label: "Tempo de leitura", about: "Some horas lendo", tone: "yellow", one: "hora", many: "horas",
    icon: "M12 21a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17M12 8v4.5l3 2",
    value: (s) => Math.floor(s.minutes / 60),
    tiers: [[1, "Aquecimento"], [10, "Mergulho"], [25, "Fôlego longo"], [50, "Outro mundo"], [100, "Mora no livro"]],
  },
  {
    id: "paginas", label: "Páginas", about: "Anote as páginas no check-in", tone: "leaf", one: "página", many: "páginas",
    icon: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
    value: (s) => s.pages,
    tiers: [[100, "Vira-página"], [500, "Calhamaço"], [1000, "Milhar"], [5000, "Saga completa"], [10000, "Papel infinito"]],
  },
  {
    id: "capitulos", label: "Capítulos", about: "Marque capítulos lidos", tone: "coral", one: "capítulo", many: "capítulos",
    icon: "M7 3h10v18l-5-4-5 4z",
    value: (s) => s.chapters,
    tiers: [[1, "Capítulo um"], [25, "Bom ritmo"], [100, "Cem capítulos"], [365, "Um por dia"], [1000, "Mil capítulos"]],
  },
  {
    id: "foco", label: "Concentração", about: "Complete blocos no modo concentração", tone: "lilac", one: "bloco", many: "blocos",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 12h.01",
    value: (s) => s.blocks,
    tiers: [[1, "Primeiro foco"], [10, "Sem distração"], [25, "Mente quieta"], [50, "Zen"], [100, "Mestre do foco"]],
  },
  {
    id: "generos", label: "Gêneros", about: "Leia livros de gêneros diferentes", tone: "coral", one: "gênero", many: "gêneros",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M15.5 8.5l-2 5-5 2 2-5z",
    value: (s) => s.genres,
    tiers: [[3, "Curioso"], [5, "Explorador"], [8, "Sem fronteira"]],
  },
  {
    id: "avaliacoes", label: "Avaliações", about: "Avalie o que você leu", tone: "pink", one: "avaliação", many: "avaliações",
    icon: "M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z",
    value: (s) => s.reviews,
    tiers: [[1, "Primeira opinião"], [5, "Palpiteiro"], [10, "Crítico"], [25, "Colunista"], [50, "Jurado"]],
  },
  {
    id: "resenhas", label: "Resenhas", about: "Escreva a resenha do que você leu, com 200 letras ou mais", tone: "sky", one: "resenha", many: "resenhas",
    icon: "M5 19l1-4L16 5l3 3L9 18zM14 7l3 3M12 20h7",
    value: (s) => s.essays,
    tiers: [[1, "Primeiras linhas"], [3, "Pena afiada"], [10, "Resenhista"], [25, "Cronista"], [50, "Voz da estante"]],
  },
  {
    id: "cedo", label: "Madrugador", about: "Faça check-in entre 4h e 8h", tone: "yellow", one: "vez", many: "vezes",
    icon: "M4 18h16M7 18a5 5 0 0 1 10 0M12 9V6M5 11l1.5 1.5M19 11l-1.5 1.5",
    value: (s) => s.early,
    tiers: [[1, "Sol nascendo"], [10, "Galo cantou"], [30, "Dono da manhã"]],
  },
  {
    id: "tarde", label: "Coruja", about: "Faça check-in depois das 22h", tone: "lilac", one: "vez", many: "vezes",
    icon: "M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5",
    value: (s) => s.late,
    tiers: [[1, "Só mais um capítulo"], [10, "Coruja"], [30, "Dono da noite"]],
  },
  {
    id: "desafios", label: "Disputas", about: "Participe de disputas de leitura", tone: "leaf", one: "disputa", many: "disputas",
    icon: "M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.5c0 3 1.5 4.5 3.5 4.5M16 5h3.5c0 3-1.5 4.5-3.5 4.5M12 13v4M8.5 20h7M12 17v3",
    value: (s) => s.challenges,
    tiers: [[1, "Topei"], [5, "Competidor"], [10, "Veterano"]],
  },
  {
    id: "vitorias", label: "Vitórias", about: "Termine uma disputa em primeiro", tone: "yellow", one: "vitória", many: "vitórias",
    icon: "M4 8l4 4 4-7 4 7 4-4-2 11H6z",
    value: (s) => s.wins,
    tiers: [[1, "Campeão"], [3, "Tricampeão"], [10, "Realeza"]],
  },
  {
    id: "maratona", label: "Maratona", about: "Leia muito em um dia só, somando os minutos", tone: "coral", one: "minuto", many: "minutos",
    icon: "M13.5 6a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4M6 10.5l4-2.5 3.5 1.5-2.5 5 3 2.5-1 4.5M11 14.5L9 18H5M13.5 9.5l2 2.5h3",
    value: (s) => s.longest,
    tiers: [[60, "Só mais uma página"], [120, "Sessão dupla"], [240, "Esqueci o almoço"], [360, "Que dia é hoje?"]],
  },
  {
    id: "relampago", label: "Relâmpago", about: "Comece e termine um livro em até três dias, com check-in da leitura", tone: "yellow", one: "livro", many: "livros",
    icon: "M13 3L5 13.5h6L10 21l9-11h-6.5z",
    value: (s) => s.fast,
    tiers: [[1, "Num piscar"], [5, "Raio duplo"], [15, "Velocidade da luz"]],
  },
  {
    id: "fenix", label: "Fênix", about: "Volte a ler depois de uma semana ou mais parado", tone: "main", one: "volta", many: "voltas",
    icon: "M12 21c-3-2-4-4.5-4-7C5.5 13.5 3.5 11.5 3 8c2.5 1.5 5 1.5 7 3l2-6 2 6c2-1.5 4.5-1.5 7-3-.5 3.5-2.5 5.5-5 6 0 2.5-1 5-4 7",
    value: (s) => s.returns,
    tiers: [[1, "Das cinzas"], [3, "Fênix"], [7, "Sete vidas"]],
  },
  {
    id: "malabarista", label: "Malabarista", about: "Leia livros diferentes no mesmo dia", tone: "pink", one: "livro no mesmo dia", many: "livros no mesmo dia",
    icon: "M12 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M19 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M12 13.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M4 14l4 3.5h8l4-3.5M9.5 17.5V21M14.5 17.5V21",
    value: (s) => s.juggled,
    tiers: [[2, "Dois pratos no ar"], [3, "Malabarista"], [5, "Circo completo"]],
  },
  {
    id: "peso", label: "Peso-pesado", about: "Termine livros com 500 páginas ou mais", tone: "sky", one: "tijolo", many: "tijolos",
    icon: "M3 10v4M6 7.5v9M18 7.5v9M21 10v4M6 12h12",
    value: (s) => s.heavy,
    tiers: [[1, "Levantou um tijolo"], [5, "Braço forte"], [15, "Construiu um muro"]],
  },
  {
    id: "saga", label: "Fim da saga", about: "Leia todos os livros de uma série, box ou coleção da estante", tone: "lilac", one: "saga", many: "sagas",
    icon: "M5 20V7h3.5v13zM8.5 20V4H12v16zM12 20V9h3v11zM15.5 9.5l3-.8L21 19l-3 .8z",
    value: (s) => s.sagas,
    tiers: [[1, "Até o último volume"], [3, "Sem pontas soltas"], [10, "Guardião das sagas"]],
  },
  {
    id: "autor", label: "Fã de carteirinha", about: "Leia vários livros do mesmo autor", tone: "pink", one: "livro do mesmo autor", many: "livros do mesmo autor",
    icon: "M4 6h16v12H4zM8.5 12.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6M6 15.8c.5-1.3 4.5-1.3 5 0M14 10h3.5M14 13.5h3.5",
    value: (s) => s.sameAuthor,
    tiers: [[3, "Virou fã"], [5, "Fã-clube"], [10, "Quase da família"]],
  },
  {
    id: "sofa", label: "Fim de semana no sofá", about: "Leia no sábado e no domingo do mesmo fim de semana", tone: "leaf", one: "fim de semana", many: "fins de semana",
    icon: "M6 11V8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3M3.5 12.5a1.8 1.8 0 0 1 3.5 0V14h10v-1.5a1.8 1.8 0 0 1 3.5 0V18h-17zM6 18v2M18 18v2",
    value: (s) => s.weekends,
    tiers: [[1, "Lugar reservado"], [5, "Marca no sofá"], [20, "Não me chame para sair"]],
  },
  {
    id: "almoco", label: "Livro no prato", about: "Faça check-in entre 11h e 14h", tone: "coral", one: "almoço", many: "almoços",
    icon: "M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 21v-7h-2.5V7c0-2.5 1-4 2.5-4z",
    value: (s) => s.lunches,
    tiers: [[1, "Couvert"], [10, "Prato principal"], [30, "Repetiu três vezes"]],
  },
  {
    id: "recado", label: "Bilhetinho", about: "Deixe um recado no check-in", tone: "yellow", one: "recado", many: "recados",
    icon: "M5 4h14v10l-6 6H5zM13 20v-6h6M8.5 8.5h7M8.5 12h3.5",
    value: (s) => s.notes,
    tiers: [[1, "Bilhete na margem"], [10, "Diário de bordo"], [50, "Memórias póstumas"]],
  },
  {
    id: "meses", label: "Volta ao sol", about: "Leia em meses diferentes", tone: "yellow", one: "mês", many: "meses",
    icon: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4",
    value: (s) => s.months,
    tiers: [[3, "Uma estação"], [6, "Meia volta"], [12, "Volta ao sol"], [24, "Segunda órbita"]],
  },
  {
    id: "festa", label: "Dia de festa", about: "Leia no Natal, em 31 de dezembro, no Ano-Novo ou em um dia do livro: 18 de abril, 23 de abril e 29 de outubro", tone: "coral", one: "data", many: "datas",
    icon: "M4 20l4.5-11 6.5 6.5zM14 9c0-2 1-3 3-3M16 11.5c2-.5 3.5 0 4.5 1M12 6.5V4M19 4h.01M20 8.5h.01M8 5h.01",
    value: (s) => s.feasts,
    tiers: [[1, "Feriado com livro"], [3, "Convidado de honra"], [6, "Calendário completo"]],
  },
  {
    id: "dez", label: "Coração mole", about: "Dê nota 10 a um livro", tone: "pink", one: "nota 10", many: "notas 10",
    icon: "M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z",
    value: (s) => s.tens,
    tiers: [[1, "Amor à primeira página"], [5, "Apaixonado"], [15, "Ama todo mundo"]],
  },
  {
    id: "exigente", label: "Paladar exigente", about: "Dê nota 4 ou menos a um livro que não agradou", tone: "lilac", one: "nota baixa", many: "notas baixas",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M8 10l2.5-.8M16 10l-2.5-.8M8.5 16c1.5-1.6 5.5-1.6 7 0",
    value: (s) => s.harsh,
    tiers: [[1, "Não desceu"], [5, "Difícil de agradar"], [15, "Terror dos autores"]],
  },
  {
    id: "emprestou", label: "Mão aberta", about: "Empreste os seus livros", tone: "leaf", one: "empréstimo", many: "empréstimos", loans: true,
    icon: "M8 8.5V4.5h8v4M12 3v9M9 9.5l3 3 3-3M3 15l3-1.5 5 2h3a1.5 1.5 0 0 1 0 3h-4M14.5 17.5L19 15.5a1.4 1.4 0 0 1 1.5 2.3L14 21l-6-1.5H3",
    value: (s) => s.lent,
    tiers: [[1, "Vai com cuidado"], [5, "Mão aberta"], [20, "Livraria ambulante"]],
  },
  {
    id: "devolveu", label: "Palavra de leitor", about: "Devolva no prazo os livros que pegou", tone: "sky", one: "devolução", many: "devoluções", loans: true,
    icon: "M4 9h11a5 5 0 0 1 0 10H8M4 9l4-4M4 9l4 4",
    value: (s) => s.returned,
    tiers: [[1, "Voltou inteiro"], [5, "Palavra de leitor"], [15, "Pode levar outro"]],
  },
  {
    id: "dias", label: "Dias com livro", about: "Leia em qualquer dia, seguido ou não", tone: "leaf", one: "dia", many: "dias",
    icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M9 15.5l2 2 4-4.5",
    value: (s) => s.days,
    tiers: [[10, "Tomou gosto"], [50, "Virou hábito"], [100, "Cem dias"], [365, "Um ano inteiro"], [1000, "Mil e um dias"]],
  },
  {
    id: "semana", label: "Semana perfeita", about: "Leia de segunda a domingo sem falhar um dia", tone: "main", one: "semana", many: "semanas",
    icon: "M4 7v10M6.7 7v10M9.4 7v10M12 7v10M14.7 7v10M17.4 7v10M20 7v10M3 12.5l18-1",
    value: (s) => s.fullWeeks,
    tiers: [[1, "Sete de sete"], [4, "Mês redondo"], [12, "Um trimestre assim"], [52, "Nem doente parou"]],
  },
  {
    id: "mes", label: "Mês caprichado", about: "Leia em muitos dias do mesmo mês", tone: "sky", one: "dia no mesmo mês", many: "dias no mesmo mês",
    icon: "M5 5.5h14V20H5zM5 10h14M12 11.5l1 2.2 2.3.2-1.8 1.5.6 2.3-2.1-1.3-2.1 1.3.6-2.3-1.8-1.5 2.3-.2zM9 3.5v4M15 3.5v4",
    value: (s) => s.bestMonth,
    tiers: [[10, "Um terço do mês"], [20, "Folhinha riscada"], [28, "Mês de ouro"]],
  },
  {
    id: "segunda", label: "Segunda sem drama", about: "Leia em segundas-feiras", tone: "coral", one: "segunda", many: "segundas",
    icon: "M7 5h8v4a4 4 0 0 1-8 0zM15 6h1.5a1.5 1.5 0 0 1 0 3H15M4 17c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 1.5 1 2.5.5M4 20.5h16",
    value: (s) => s.mondays,
    tiers: [[1, "Sobreviveu"], [10, "Nem doeu"], [30, "Garfield não aprova"]],
  },
  {
    id: "noitada", label: "Programa de sábado", about: "Faça check-in na noite de sexta ou de sábado, depois das 19h", tone: "lilac", one: "noite", many: "noites",
    icon: "M6 10h12l-1.5 10h-9zM6 10a2 2 0 0 1 1-4 3 3 0 0 1 5-1.5A3 3 0 0 1 17 6a2 2 0 0 1 1 4M10 10l.5 10M14 10l-.5 10",
    value: (s) => s.nightsIn,
    tiers: [[1, "Cancelei tudo"], [10, "Balada em casa"], [30, "Lista VIP do sofá"]],
  },
  {
    id: "tarde-boa", label: "Café da tarde", about: "Faça check-in entre 14h e 18h", tone: "yellow", one: "tarde", many: "tardes",
    icon: "M6 10h10v5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4zM16 11.5h1.5a2 2 0 0 1 0 4H16M4 21.5h14M9 7.5c-1-1.5 1-2 0-3.5M13 7.5c-1-1.5 1-2 0-3.5",
    value: (s) => s.afternoons,
    tiers: [[1, "Cafezinho"], [10, "Com bolo"], [30, "Garrafa térmica"]],
  },
  {
    id: "insone", label: "Insone", about: "Faça check-in entre 1h e 4h da manhã", tone: "sky", one: "madrugada", many: "madrugadas",
    icon: "M3 12c4-6 14-6 18 0-4 6-14 6-18 0M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M5 5l1.5 2M19 5l-1.5 2M12 3v2",
    value: (s) => s.sleepless,
    tiers: [[1, "Cadê o sono?"], [10, "Conversa com o teto"], [30, "Vampiro de biblioteca"]],
  },
  {
    id: "hora-cheia", label: "Hora cheia", about: "Leia uma hora ou mais em um check-in", tone: "leaf", one: "vez", many: "vezes",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 12V3M12 12h.01M12 7v5l0 0",
    value: (s) => s.longSits,
    tiers: [[1, "Nem levantou"], [10, "Cadeira cativa"], [50, "Criou raiz"]],
  },
  {
    id: "pouquinho", label: "De pouquinho", about: "Leia só até 10 minutos em um check-in", tone: "pink", one: "vez", many: "vezes",
    icon: "M12 3c3 4 5.5 6.5 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 9.5 9 7 12 3M9.5 14a2.5 2.5 0 0 0 2.5 2.5",
    value: (s) => s.sips,
    tiers: [[1, "Uma golada"], [10, "Conta-gotas"], [50, "Encheu o balde"]],
  },
  {
    id: "paginas-dia", label: "Vira-página turbo", about: "Leia muitas páginas em um dia só", tone: "coral", one: "página no mesmo dia", many: "páginas no mesmo dia",
    icon: "M5 4h9l5 5v11H5zM14 4v5h5M8 13h5M8 16.5h8M11 9.5H8",
    value: (s) => s.mostPages,
    tiers: [[50, "Dedo ligeiro"], [100, "Três dígitos"], [200, "Vento nas folhas"], [400, "Livro em um dia"]],
  },
  {
    id: "capitulos-dia", label: "Só mais esse", about: "Marque muitos capítulos em um dia só", tone: "lilac", one: "capítulo no mesmo dia", many: "capítulos no mesmo dia",
    icon: "M5 5l7 7-7 7M12 5l7 7-7 7",
    value: (s) => s.mostChapters,
    tiers: [[3, "Só mais esse"], [7, "Eu disse só mais esse"], [15, "Ninguém acredita mais"]],
  },
  {
    id: "autores", label: "Roda de autores", about: "Leia autores diferentes", tone: "leaf", one: "autor", many: "autores",
    icon: "M8 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M16 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M3 18a5 5 0 0 1 9-3 5 5 0 0 1 9 3M12 15v4",
    value: (s) => s.authors,
    tiers: [[5, "Mesa cheia"], [15, "Sarau"], [40, "Academia particular"], [100, "Congresso mundial"]],
  },
  {
    id: "finos", label: "Livro de bolso", about: "Termine livros com até 150 páginas", tone: "yellow", one: "livrinho", many: "livrinhos",
    icon: "M5 5h14v7a7 7 0 0 1-14 0zM5 9h14M12 9v3",
    value: (s) => s.slim,
    tiers: [[1, "Cabe no bolso"], [5, "Bolso cheio"], [20, "Calça cargo"]],
  },
  {
    id: "devagar", label: "Devagar e sempre", about: "Termine um livro que levou dois meses ou mais", tone: "leaf", one: "livro", many: "livros",
    icon: "M4 15a7 6 0 0 1 13 0zM17 14c0-3 4-3 4-.5 0 1.5-1.5 2-4 1.5M6.5 15v3M14 15v3M8 12h5",
    value: (s) => s.slow,
    tiers: [[1, "Sem pressa"], [5, "Passo de tartaruga"], [15, "Vinho de guarda"]],
  },
  {
    id: "releituras", label: "De novo!", about: "Releia livros", tone: "sky", one: "releitura", many: "releituras",
    icon: "M5 11a7 7 0 0 1 12-4l2 2M19 5v4h-4M19 13a7 7 0 0 1-12 4l-2-2M5 19v-4h4",
    value: (s) => s.rereads,
    tiers: [[1, "Bis"], [5, "Mais uma vez"], [15, "Sabe as falas"]],
  },
  {
    id: "colheita", label: "Colheita", about: "Termine vários livros no mesmo mês", tone: "main", one: "livro no mesmo mês", many: "livros no mesmo mês",
    icon: "M4 11h16l-2 9H6zM8 11l3-6M16 11l-3-6M9.5 14v3M14.5 14v3",
    value: (s) => s.bestHarvest,
    tiers: [[2, "Cesta na mão"], [4, "Um por semana"], [8, "Safra recorde"]],
  },
  {
    id: "textao", label: "Textão", about: "Escreva resenhas com 1.000 letras ou mais", tone: "pink", one: "textão", many: "textões",
    icon: "M4 5h16M4 9h16M4 13h16M4 17h16M4 21h9",
    value: (s) => s.longEssays,
    tiers: [[1, "Senta que lá vem"], [5, "Rolou a tela"], [15, "Quase um livro"]],
  },
  {
    id: "muro", label: "Em cima do muro", about: "Dê nota entre 5 e 7 a um livro", tone: "yellow", one: "nota morna", many: "notas mornas",
    icon: "M4 11h16v9H4zM4 15.5h16M9 11v4.5M15 11v4.5M12 15.5V20M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
    value: (s) => s.lukewarm,
    tiers: [[1, "Talvez"], [5, "Tem seus pontos"], [15, "Mora no muro"]],
  },
  {
    id: "colecao", label: "Colecionador", about: "Coloque livros seus na estante do app", tone: "coral", one: "livro na estante", many: "livros na estante", shelf: true,
    icon: "M4 20h16M5 20V6h3v14M8 20V4h4v16M12 20V8h3v12M15.5 8.5l3-.8L21 19.5l-3 .5",
    value: (s) => s.shelf,
    tiers: [[10, "Primeira prateleira"], [50, "Cadê o espaço?"], [100, "Três dígitos de lombada"], [300, "Parede de livros"]],
  },
  {
    id: "desejos", label: "Lista sem fim", about: "Guarde livros em Quero ler", tone: "pink", one: "desejo", many: "desejos", shelf: true,
    icon: "M6 3h12v18l-6-4-6 4zM12 13.5s-3-1.8-3-4a1.6 1.6 0 0 1 3-.7 1.6 1.6 0 0 1 3 .7c0 2.2-3 4-3 4",
    value: (s) => s.wishes,
    tiers: [[5, "Só olhando"], [25, "Um dia eu leio"], [100, "Precisa de outra vida"]],
  },
  {
    id: "sol-a-sol", label: "De sol a sol", about: "Leia antes das 8h e depois das 20h no mesmo dia", tone: "yellow", one: "dia", many: "dias",
    icon: "M3 12h18M8 12a4 4 0 0 1 8 0M12 3v2M5.5 5.5L7 7M18.5 5.5L17 7M14 16a4 4 0 1 0 2 5 3.5 3.5 0 0 1-2-5",
    value: (s) => s.dawnToDusk,
    tiers: [[1, "Abriu e fechou o dia"], [7, "Turno dobrado"], [30, "Sem hora para parar"]],
  },
  {
    id: "pontualidade", label: "Hora marcada", about: "Faça check-in muitas vezes na mesma hora do dia", tone: "sky", one: "vez na mesma hora", many: "vezes na mesma hora",
    icon: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 9v4h3M4 6l3-3M20 6l-3-3M7 19l-2 2M17 19l2 2",
    value: (s) => s.sameHour,
    tiers: [[5, "Virou costume"], [20, "Dá para acertar o relógio"], [60, "Relojoeiro"]],
  },
  {
    id: "assinatura", label: "Assinatura mensal", about: "Termine livros em meses diferentes", tone: "leaf", one: "mês", many: "meses",
    icon: "M4 5h16v15H4zM4 9.5h16M8 3v4M16 3v4M8 13h8v4H8zM12 13v4",
    value: (s) => s.monthsFinished,
    tiers: [[3, "Três parcelas"], [6, "Meio ano em dia"], [12, "Assinante fiel"], [24, "Sócio fundador"]],
  },
  {
    id: "centena", label: "Clube da centena", about: "Leia 100 páginas ou mais em um dia", tone: "pink", one: "dia", many: "dias",
    icon: "M4 9l2-1.5V16M11 7.5c-3 0-3 8.5 0 8.5s3-8.5 0-8.5M18 7.5c-3 0-3 8.5 0 8.5s3-8.5 0-8.5M4 19.5h16",
    value: (s) => s.bigDays,
    tiers: [[1, "Primeira centena"], [5, "De cem em cem"], [20, "Cem é pouco"]],
  },
  {
    id: "especialista", label: "Especialista", about: "Leia muitos livros do mesmo gênero", tone: "lilac", one: "livro do mesmo gênero", many: "livros do mesmo gênero",
    icon: "M2 9l10-4 10 4-10 4zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6",
    value: (s) => s.sameGenre,
    tiers: [[5, "Achou a praia"], [15, "Doutor no assunto"], [40, "Dá aula disso"]],
  },
  {
    id: "alfabeto", label: "De A a Z", about: "Leia livros que começam com letras diferentes", tone: "coral", one: "letra", many: "letras",
    icon: "M3 18L7 6l4 12M4.5 14h5M14 6h7l-7 12h7",
    value: (s) => s.letters,
    tiers: [[5, "Sopa de letrinhas"], [12, "Meio alfabeto"], [18, "Quase o dicionário"], [23, "Só falta o W"]],
  },
  {
    id: "titulo-comprido", label: "Título sem fôlego", about: "Leia livros com seis palavras ou mais no título", tone: "yellow", one: "livro", many: "livros",
    icon: "M3 8h18M3 12h18M3 16h11M17 16h.01M20 16h.01",
    value: (s) => s.longTitles,
    tiers: [[1, "Respira no meio"], [5, "Não cabe na lombada"], [20, "O nome já é um capítulo"]],
  },
  {
    id: "numeros", label: "Contabilidade", about: "Leia livros com número no título", tone: "sky", one: "livro", many: "livros",
    icon: "M9 4L7 20M17 4l-2 16M4 9h16.5M3.5 15H20",
    value: (s) => s.numbered,
    tiers: [[1, "Conta um"], [3, "Conta de somar"], [10, "Tabuada completa"]],
  },
  {
    id: "meta-em-serie", label: "Meta em série", about: "Bata a meta do dia em dias seguidos", tone: "leaf", one: "dia seguido", many: "dias seguidos",
    icon: "M8 16a5 5 0 1 0 0-10 5 5 0 0 0 0 10M8 11h.01M11 15.5a5 5 0 1 0 2-9.5M16 18a5 5 0 0 0 1-11.5",
    value: (s) => s.goalStreak,
    tiers: [[3, "Três de três"], [7, "Semana na mosca"], [30, "Mira perfeita"]],
  },
  {
    id: "morando", label: "Hóspede do livro", about: "Passe muitas horas em um livro só", tone: "coral", one: "hora no mesmo livro", many: "horas no mesmo livro",
    icon: "M4 5.5C7 4 10 4.5 12 6c2-1.5 5-2 8-.5V19c-3-1.5-6-1-8 .5-2-1.5-5-2-8-.5zM9 16v-4l3-2.5 3 2.5v4M12 16v-2",
    value: (s) => s.oneBookHours,
    tiers: [[5, "Fez check-in"], [10, "Desfez a mala"], [25, "Recebe carta lá"]],
  },
  {
    id: "regua", label: "Régua completa", about: "Dê notas diferentes uma da outra", tone: "pink", one: "nota diferente", many: "notas diferentes",
    icon: "M3 9h18v7H3zM6 9v3M9 9v4M12 9v3M15 9v4M18 9v3",
    value: (s) => s.scores,
    tiers: [[3, "Três medidas"], [6, "Régua de escola"], [10, "Trena"]],
  },
  {
    id: "caprichou", label: "Caprichou no recado", about: "Escreva recados com 100 letras ou mais no check-in", tone: "yellow", one: "recado", many: "recados",
    icon: "M4 4h16v12l-4 4H4zM16 20v-4h4M7.5 8h9M7.5 11.5h9M7.5 15h5",
    value: (s) => s.longNotes,
    tiers: [[1, "Passou da margem"], [10, "Precisou de outra folha"], [30, "Virou diário"]],
  },
  {
    id: "tomates", label: "Molho de tomate", about: "Complete muitos blocos de concentração no mesmo dia", tone: "main", one: "bloco no mesmo dia", many: "blocos no mesmo dia",
    icon: "M12 8c-5-2-8 1-8 5.5S8 21 12 21s8-3 8-7.5S17 6 12 8M12 8V4M12 8L8.5 5.5M12 8l3.5-2.5",
    value: (s) => s.blocksInDay,
    tiers: [[2, "Dois tomates"], [4, "Salada"], [8, "Molho para a semana"]],
  },
  {
    id: "quarta", label: "Meio da semana", about: "Leia em quartas-feiras", tone: "lilac", one: "quarta", many: "quartas",
    icon: "M4 8c0-2 3-4 8-4s8 2 8 4zM4 16h16v1.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM3 12c2-1.5 3 1.5 5 0s3 1.5 5 0 3 1.5 5 0 2 .5 3 0",
    value: (s) => s.wednesdays,
    tiers: [[1, "Já é quase sexta"], [10, "Recheio da semana"], [30, "Quarta sagrada"]],
  },
  {
    id: "dobradinha", label: "Dobradinha", about: "Termine dois livros ou mais no mesmo dia", tone: "main", one: "dia", many: "dias",
    icon: "M4 6h9v13H4zM8 6V3.5h9v13h-4M6.5 12.5l1.5 1.5 3-3",
    value: (s) => s.doubles,
    tiers: [[1, "Dois coelhos"], [3, "Liquidação"], [10, "Linha de chegada"]],
  },
];

/** Cada tipo de badge com o nível em que a pessoa está e o que falta para o próximo. */
export const badgesOf = (stats: ReadingStats) =>
  BADGES.map(({ value, tiers, ...kind }) => {
    const now = value(stats);
    const level = tiers.filter(([goal]) => now >= goal).length;
    return { ...kind, now, level, name: level ? tiers[level - 1]![1] : null, next: tiers[level]?.[0] ?? null, tiers: tiers.map(([goal, name]) => ({ goal, name })) };
  });

export type Badge = ReturnType<typeof badgesOf>[number];
/** key é o que fica guardado no check-in: o tipo e o nível. */
export type Won = Pick<Badge, "id" | "icon" | "tone"> & { key: string; name: string; /** O que a pessoa fez para ganhar: "25 livros". */ why: string };

export const wonByKey = (key: string): Won[] => {
  const [id, level] = key.split(":");
  const at = Number(level) - 1;
  const kind = BADGES.find((b) => b.id === id);
  const tier = kind?.tiers[at];
  if (kind && tier) return [{ key, id: kind.id, icon: kind.icon, tone: kind.tone, name: tier[1], why: `${tier[0].toLocaleString("pt-BR")} ${tier[0] === 1 ? kind.one : kind.many}` }];
  const todo = TODOS.find((t) => t.id === id);
  return todo?.tiers[at] ? [{ key, id: todo.id, icon: todo.icon, tone: todo.tone, name: todo.name, why: at ? `nível ${level}` : todo.about.toLowerCase() }] : [];
};

type Leveled = Pick<Badge | TodoBadge, "id" | "level">;

/** As que apareceram entre um momento e outro. */
export const newBadges = (before: Leveled[], after: Leveled[]) => {
  const had = new Map(before.map((b) => [b.id, b.level]));
  return after.flatMap(({ id, level }) => {
    const from = had.get(id) ?? 0;
    return Array.from({ length: Math.max(0, level - from) }, (_, i) => wonByKey(`${id}:${from + i + 1}`)).flat();
  });
};

/** O nível mais alto de cada tipo que a pessoa já ganhou, dos mais difíceis para os mais fáceis. */
export const bestBadges = (badges: Leveled[]) => badges.filter((b) => b.level).sort((a, b) => b.level - a.level).flatMap((b) => wonByKey(`${b.id}:${b.level}`));
