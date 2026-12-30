import { addDays } from "./dates";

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
};

/** O que vale ponto. As metas pesam mais que o tamanho da leitura, para o nível servir para todo mundo. */
export const POINTS = { day: 10, goal: 20, chapter: 5, book: 50 };
export const pointsOf = (n: { days: number; goals: number; chapters: number; books: number }) =>
  n.days * POINTS.day + n.goals * POINTS.goal + n.chapters * POINTS.chapter + n.books * POINTS.book;

/** O nível sobe a cada 100, 200, 300 pontos a mais. */
export function levelOf(points: number) {
  let [level, from] = [1, 0];
  while (points >= from + level * 100) from += level++ * 100;
  return { level, from, to: from + level * 100 };
}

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

type Kind = { id: string; label: string; about: string; tone: string; icon: string; one: string; many: string; value: (s: ReadingStats) => number; tiers: [goal: number, name: string][] };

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
    id: "platina", label: "Platina", about: "Leia todos os capítulos da trilha de um livro, passe no quiz de cada um e responda ao do livro", tone: "sky", one: "livro", many: "livros",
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
  const kind = BADGES.find((b) => b.id === id);
  const tier = kind?.tiers[Number(level) - 1];
  return kind && tier ? [{ key, id: kind.id, icon: kind.icon, tone: kind.tone, name: tier[1], why: `${tier[0].toLocaleString("pt-BR")} ${tier[0] === 1 ? kind.one : kind.many}` }] : [];
};

/** As que apareceram entre um momento e outro. */
export const newBadges = (before: Badge[], after: Badge[]) =>
  after.flatMap(({ id, tiers, level }, i) => tiers.slice(before[i]!.level, level).flatMap((_, j) => wonByKey(`${id}:${before[i]!.level + j + 1}`)));

/** O nível mais alto de cada tipo que a pessoa já ganhou, dos mais difíceis para os mais fáceis. */
export const bestBadges = (badges: Badge[]) => badges.filter((b) => b.level).sort((a, b) => b.level - a.level).flatMap((b) => wonByKey(`${b.id}:${b.level}`));
