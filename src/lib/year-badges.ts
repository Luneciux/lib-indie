// As 50 badges do ano: coisas para ir fazendo de janeiro a dezembro. Em cada ano elas recomeçam.
// Umas o app percebe sozinho, pelos números do ano. Das outras só a pessoa sabe, e ela marca.

/** O primeiro ano com badges do ano. */
export const FIRST_YEAR = 2027;
/** O ano que está valendo. Antes do primeiro, a tela já mostra o que vem. */
export const yearOn = (day: string) => Math.max(FIRST_YEAR, Number(day.slice(0, 4)));

/** O que o app conta sozinho em um ano. */
export type YearCounts = Record<
  "added" | "wished" | "january" | "finished" | "thick" | "thin" | "newAuthor" | "newGenre" | "oneWord" | "again" | "lent" | "borrowed" | "joined" | "streak" | "days" | "months" | "sundays" | "essays",
  number
>;

type YearGoal = {
  id: string;
  name: string;
  about: string;
  icon: string;
  /** Sem isto, só a pessoa pode marcar. */
  auto?: { goal: number; count: keyof YearCounts };
  /** O app pode não saber, por falta de páginas, gênero ou autor no cadastro. Aí também dá para marcar. */
  byHand?: boolean;
  /** Fala de empréstimo, que só a família vê. */
  loans?: boolean;
};

export const YEAR_GROUPS: { id: string; title: string; tone: string; items: YearGoal[] }[] = [
  {
    id: "lugares", title: "Em outro lugar", tone: "sky",
    items: [
      { id: "cafeteria", name: "Café com livro", about: "Leia em uma cafeteria", icon: "M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5V6M12.5 3.5V6" },
      { id: "praca", name: "Sombra boa", about: "Leia em uma praça ou em um parque", icon: "M12 21v-9M12 16l2.5-2.5M12 3a5 5 0 0 1 4.6 7A4 4 0 0 1 15 17H9a4 4 0 0 1-1.6-7A5 5 0 0 1 12 3" },
      { id: "estrada", name: "Pé na estrada", about: "Leia no meio de uma viagem", icon: "M5 5h14v12H5zM5 12h14M7.5 17v2.5M16.5 17v2.5M8 14.5h.01M16 14.5h.01" },
      { id: "agua", name: "Livro à beira d'água", about: "Leia perto do mar, de um rio ou de uma piscina", icon: "M3 15c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M3 19c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7" },
      { id: "biblioteca", name: "Silêncio, por favor", about: "Visite uma biblioteca pública", icon: "M4 9l8-5 8 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16" },
      { id: "rede", name: "Balanço", about: "Leia em uma rede ou em uma cadeira de balanço", icon: "M4 4v16M20 4v16M4 8c3 8 13 8 16 0M4 8c4 4.5 12 4.5 16 0" },
      { id: "fila", name: "Que fila?", about: "Leia enquanto espera, em uma fila ou no consultório", icon: "M7 4h10M7 20h10M8 4c0 6 8 8 8 16M16 4c0 6-8 8-8 16" },
      { id: "chuva", name: "Barulho de chuva", about: "Leia em um dia de chuva, sem pressa", icon: "M7 14a4 4 0 0 1 .5-8A5 5 0 0 1 17 7.5a3.3 3.3 0 0 1 0 6.5zM8.5 17l-1 3M12.5 17l-1 3M16.5 17l-1 3" },
      { id: "vela", name: "Acabou a luz", about: "Leia à luz de vela ou de lanterna", icon: "M9 11h6v10H9zM12 11V9.5M12 3c2 2 2.5 3 2.5 4a2.5 2.5 0 0 1-5 0c0-1 .5-2 2.5-4" },
      { id: "celular", name: "Antes do celular", about: "Comece o dia com o livro, antes de olhar o celular", icon: "M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3M3.5 4.5l17 15" },
    ],
  },
  {
    id: "estante", title: "Para a estante", tone: "coral",
    items: [
      { id: "novo", name: "Cheiro de livro novo", about: "Compre um livro novo", icon: "M6 8h12l1 12H5zM9 10V7a3 3 0 0 1 6 0v3" },
      { id: "sebo", name: "Caça ao tesouro", about: "Ache um livro em um sebo", icon: "M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12M15.5 15.5L20 20M8.5 9.5h5M8.5 12.5h3" },
      { id: "ganhei", name: "Veio com laço", about: "Ganhe um livro de presente", icon: "M4 9h16v4H4zM5.5 13h13v7h-13zM12 9v11M12 9C8 9 7 7.5 7.5 6s3-1.5 4.5 3c1.5-4.5 4-4.5 4.5-3S16 9 12 9" },
      { id: "presente", name: "Embrulha para presente", about: "Dê um livro de presente", icon: "M12 10L5 6v8zM12 10l7-4v8zM10.5 12L8 20M13.5 12l2.5 8" },
      { id: "doar", name: "Passa adiante", about: "Doe um livro que já cumpriu o papel dele", icon: "M4 11v9h16v-9M12 15V4M8 8l4-4 4 4" },
      { id: "faxina", name: "Dia de faxina", about: "Tire tudo da estante, limpe e arrume de novo", icon: "M14.5 3L12 11M7 11h9l1.5 9H5zM9 15.5V20M13 15.5V20" },
      { id: "dez-novos", name: "Prateleira apertada", about: "Coloque 10 livros na estante do app", auto: { goal: 10, count: "added" }, icon: "M4 4v13M8 4v13M12 4v13M3 20h18M18 7v6M15 10h6" },
      { id: "dez-desejos", name: "Olho grande", about: "Guarde 10 livros em Quero ler", auto: { goal: 10, count: "wished" }, icon: "M6 3h12v18l-6-4-6 4zM12 7.5v5M9.5 10h5" },
    ],
  },
  {
    id: "livros", title: "Livros diferentes", tone: "pink",
    items: [
      { id: "janeiro", name: "Largou na frente", about: "Termine um livro em janeiro", auto: { goal: 1, count: "january" }, icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M11 13.5l1.5-1v5" },
      { id: "doze", name: "Uma dúzia", about: "Termine 12 livros", auto: { goal: 12, count: "finished" }, icon: "M5 16h14v4H5zM6.5 12h12v4h-12zM5 8h13v4H5zM8 4h9v4H8z" },
      { id: "tijolao", name: "Tijolão", about: "Termine um livro com 500 páginas ou mais", auto: { goal: 1, count: "thick" }, byHand: true, icon: "M4 7h16v11H4zM4 12.5h16M10 7v5.5M15 12.5V18" },
      { id: "curto", name: "Peso-pluma", about: "Termine um livro com até 150 páginas", auto: { goal: 1, count: "thin" }, byHand: true, icon: "M5 19c0-9 5-14 14-14 0 8-4 12-11 12M5 19l8-8" },
      { id: "secular", name: "Mais velho que a vovó", about: "Leia um livro escrito há mais de 100 anos", icon: "M7 4h10a2 2 0 0 1 2 2v1.5h-4M15 7v11a2.5 2.5 0 0 1-2.5 2.5H6A2 2 0 0 1 4 18.5V17h8M7 4a2 2 0 0 0-2 2v11" },
      { id: "forno", name: "Saiu do forno", about: "Leia um livro lançado neste ano", icon: "M5 11h14a7 7 0 0 1-14 0M3.5 11h17M9 8c-1-1.5 1-2.5 0-4M14.5 8c-1-1.5 1-2.5 0-4" },
      { id: "brasil", name: "Prata da casa", about: "Leia um autor brasileiro", icon: "M3.5 5.5h17v13h-17zM12 7.5l6.5 4.5-6.5 4.5L5.5 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4" },
      { id: "passaporte", name: "Carimbo no passaporte", about: "Leia um autor de um país que você nunca leu", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18" },
      { id: "autor-novo", name: "Prazer em conhecer", about: "Termine um livro de um autor novo para você", auto: { goal: 1, count: "newAuthor" }, byHand: true, icon: "M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3.5 20a6.5 6.5 0 0 1 13 0M18 8v6M15 11h6" },
      { id: "genero-novo", name: "Fora da bolha", about: "Termine um livro de um gênero que você nunca lê", auto: { goal: 1, count: "newGenre" }, byHand: true, icon: "M12 3v18M12 5h6l2 2-2 2h-6M12 11H6l-2 2 2 2h6" },
      { id: "poesia", name: "Rimou", about: "Leia um livro de poesia", icon: "M5 8h5v5c0 2-1.5 3.5-4 4M14 8h5v5c0 2-1.5 3.5-4 4" },
      { id: "quadrinhos", name: "Quadro a quadro", about: "Leia uma HQ ou um mangá", icon: "M4 5h16v11h-8l-4 4v-4H4zM12 7.5v4M12 13.5h.01" },
      { id: "capa", name: "Julgou pela capa", about: "Escolha um livro só pela capa e leia", icon: "M3 12c4-7 14-7 18 0-4 7-14 7-18 0M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6" },
      { id: "uma-palavra", name: "Uma palavra só", about: "Termine um livro com uma palavra só no título", auto: { goal: 1, count: "oneWord" }, byHand: true, icon: "M5 19l7-15 7 15M8 13h8" },
      { id: "segunda-chance", name: "Segunda chance", about: "Volte a um livro que você largou e vá até o fim", icon: "M19 12a7 7 0 1 1-2.5-5.4M17 3v4h-4" },
      { id: "releitura", name: "Déjà vu", about: "Releia um livro de que você gosta", auto: { goal: 1, count: "again" }, byHand: true, icon: "M12 12c-2-3-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1 5.5-4s3.5-4 5.5-4a4 4 0 0 1 0 8c-2 0-3.5-1-5.5-4" },
      { id: "filme", name: "O livro é melhor", about: "Leia o livro e veja o filme ou a série", icon: "M4 10h16v10H4zM4 10V5h16v5M9 5l-2 5M14 5l-2 5" },
      { id: "biografia", name: "Vida dos outros", about: "Leia uma biografia ou um livro de memórias", icon: "M5 3.5h14v17H5zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8 17.5c.5-3.5 7.5-3.5 8 0" },
      { id: "adiado", name: "Agora vai", about: "Leia aquele livro que você adia há anos", icon: "M3 19l7-12 4 6 2-3 5 9zM10 7V3l4 1.5L10 6" },
    ],
  },
  {
    id: "gente", title: "Com gente", tone: "leaf",
    items: [
      { id: "voz-alta", name: "Em voz alta", about: "Leia um trecho em voz alta para alguém", icon: "M4 10v4h3l8 4V6l-8 4zM18 9.5c1.3 1.5 1.3 3.5 0 5M8 14.5V19h2.5" },
      { id: "empresta", name: "Cuida bem dele", about: "Empreste um livro seu", auto: { goal: 1, count: "lent" }, loans: true, icon: "M4 8h15l-4-4M20 16H5l4 4" },
      { id: "de-outro", name: "Estante alheia", about: "Termine um livro que é de outra pessoa", auto: { goal: 1, count: "borrowed" }, byHand: true, icon: "M4 11l8-7 8 7v9H4zM9 20v-6h6v6" },
      { id: "indicacao", name: "Aceito sugestões", about: "Leia um livro que alguém indicou", icon: "M9 17a6 6 0 1 1 6 0v1.5H9zM10 21h4" },
      { id: "disputa", name: "Desafio aceito", about: "Entre em uma disputa de leitura", auto: { goal: 1, count: "joined" }, icon: "M6 21V4M6 5h12l-3 4 3 4H6" },
      { id: "junto", name: "Leitura a dois", about: "Leia o mesmo livro junto com alguém", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.5M17 14a5.5 5.5 0 0 1 3.5 5" },
      { id: "evento", name: "Crachá no peito", about: "Vá a uma feira, um lançamento ou um clube do livro", icon: "M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3zM14 7v2M14 11v2M14 15v2" },
      { id: "carta", name: "Oi, autor", about: "Mande uma mensagem para um autor ou ganhe um autógrafo", icon: "M4 6h16v12H4zM4 7l8 6 8-6" },
    ],
  },
  {
    id: "ritmo", title: "No ritmo", tone: "yellow",
    items: [
      { id: "trinta", name: "Corrente inteira", about: "Leia 30 dias seguidos dentro do ano", auto: { goal: 30, count: "streak" }, icon: "M9.5 14.5l5-5M11 7l2-2a4 4 0 0 1 6 6l-2 2M13 17l-2 2a4 4 0 0 1-6-6l2-2" },
      { id: "cem-dias", name: "Clube dos cem", about: "Leia em 100 dias do ano", auto: { goal: 100, count: "days" }, icon: "M12 3l2 3.5L18 6l-.5 4 3.5 2-3.5 2 .5 4-4-.5-2 3.5-2-3.5-4 .5.5-4L3 12l3.5-2L6 6l4 .5z" },
      { id: "doze-meses", name: "Folhinha completa", about: "Leia em todos os meses do ano", auto: { goal: 12, count: "months" }, icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M9 13.5h.01M12 13.5h.01M15 13.5h.01M9 16.5h.01M12 16.5h.01M15 16.5h.01" },
      { id: "domingos", name: "Domingo de livro", about: "Leia em 10 domingos", auto: { goal: 10, count: "sundays" }, icon: "M4 17h16M7 17a5 5 0 0 1 10 0M12 8V5M5.5 10.5L7 12M18.5 10.5L17 12M7 20.5h10" },
      { id: "resenhas", name: "Uma por estação", about: "Escreva 4 resenhas, com 200 letras ou mais", auto: { goal: 4, count: "essays" }, icon: "M5 19l1-4L16 5l3 3L9 18zM14 7l3 3M12 20h7" },
    ],
  },
];
export const YEAR_GOALS = YEAR_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, tone: g.tone, group: g.id })));

type Mark = { id: string; day: string; note: string };

/** Cada badge do ano com o que já foi feito. */
export const yearBadges = (counts: YearCounts, marks: Mark[]) =>
  YEAR_GOALS.map((g) => {
    const mark = marks.find((m) => m.id === g.id) ?? null;
    const now = g.auto ? Math.min(counts[g.auto.count], g.auto.goal) : 0;
    return { ...g, mark, now, done: mark !== null || (g.auto !== undefined && now >= g.auto.goal) };
  });
export type YearBadge = ReturnType<typeof yearBadges>[number];

/** A pessoa pode marcar esta com a mão. */
export const canMark = (g: Pick<YearGoal, "auto" | "byHand">) => !g.auto || g.byHand === true;
