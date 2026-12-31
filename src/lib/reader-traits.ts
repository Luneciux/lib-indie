import type { LovedBook } from "./loved-books";

/** Os seis jeitos de gostar de um livro. Cada valor vai de -2 (lado esquerdo) a 2 (lado direito). */
export type Traits = readonly [world: number, tone: number, speed: number, hook: number, aim: number, age: number];

export const AXES = [
  { key: "mundo", left: "Pé no chão", right: "Mundos inventados" },
  { key: "clima", left: "Leve", right: "Sombrio" },
  { key: "ritmo", left: "Sem pressa", right: "De perder o sono" },
  { key: "gancho", left: "Pelas pessoas", right: "Pela trama" },
  { key: "busca", left: "Para sentir", right: "Para aprender" },
  { key: "epoca", left: "Clássicos", right: "Atuais" },
] as const;
export type AxisKey = (typeof AXES)[number]["key"];

/** O que um livro costuma ser, quando só se sabe o gênero dele. */
export const GENRE_TRAITS: Record<string, Traits> = {
  Quadrinhos: [0.5, 0, 1, 0, -0.5, 0.5],
  Infantojuvenil: [0.5, -1.5, 0.5, -0.5, -1, 0],
  Religião: [-0.5, 0, -1, 0, 1, 0],
  Culinária: [-2, -1.5, 0, 0, 1.5, 0.5],
  Negócios: [-2, -0.5, 0, 0, 2, 1],
  Autoajuda: [-2, -0.5, 0, 0, 1.5, 1],
  "Biografia e memórias": [-2, 0, -0.5, -1.5, 0.5, 0],
  Fantasia: [2, 0, 1, 0.5, -1, 0.5],
  "Ficção científica": [1.5, 0.5, 0.5, 1, 0, 0],
  Terror: [1, 2, 1, 1, -1.5, 0],
  "Suspense e policial": [-1, 1, 1.5, 2, -1, 0],
  Poesia: [-0.5, 0, -1.5, -0.5, -2, -0.5],
  Teatro: [-0.5, 0, 0, -0.5, -1, -1.5],
  "Contos e crônicas": [-1, -0.5, 0, -0.5, -1, -0.5],
  Romance: [-1, 0, -0.5, -1, -1.5, 0],
  História: [-2, 0.5, -0.5, 0, 2, 0],
  Ciência: [-1.5, 0, -0.5, 0, 2, 0.5],
  Filosofia: [-1, 0, -1.5, 0, 2, -1],
  Psicologia: [-2, 0, -0.5, -0.5, 1.5, 0.5],
  Arte: [-1.5, -0.5, -1, 0, 1, 0],
  Sociedade: [-2, 0.5, -0.5, -0.5, 1.5, 1],
};

export type Side = { id: string; hook: string };
/** Dois livros que puxam para lados opostos. O primeiro é o lado esquerdo do eixo. */
export type Duel = { axis: AxisKey; sides: readonly [Side, Side] };

const duel = (axis: AxisKey, a: string, hookA: string, b: string, hookB: string): Duel => ({ axis, sides: [{ id: a, hook: hookA }, { id: b, hook: hookB }] });

/** O primeiro de cada eixo serve para qualquer pessoa. Os outros entram quando combinam com o que ela já tocou. */
export const DUELS: Duel[] = [
  duel("mundo", "capitaes-da-areia", "Meninos de rua fazem de Salvador a casa deles", "o-hobbit", "Um hobbit sai de casa atrás do tesouro de um dragão"),
  duel("mundo", "e-assim-que-acaba", "Um amor de hoje, com escolhas difíceis", "corte-de-espinhos-e-rosas", "Uma caçadora presa no reino das fadas"),
  duel("mundo", "steve-jobs", "Como um homem teimoso mudou a tecnologia", "duna", "Famílias brigam por um planeta de areia"),
  duel("mundo", "extraordinario", "O primeiro ano de escola de um menino diferente", "o-ladrao-de-raios", "Um garoto descobre que é filho de um deus grego"),
  duel("clima", "o-guia-do-mochileiro-das-galaxias", "A Terra acaba, e a viagem é de rir", "1984", "Um governo vigia até o pensamento"),
  duel("clima", "diario-de-um-banana", "Greg só quer sobreviver à escola", "o-iluminado", "Uma família sozinha em um hotel que não quer ninguém"),
  duel("clima", "orgulho-e-preconceito", "Ela não suporta ele. Por enquanto", "o-morro-dos-ventos-uivantes", "Um amor que vira vingança"),
  duel("clima", "one-piece", "Um garoto de borracha quer ser o rei dos piratas", "maus", "Um pai conta ao filho como sobreviveu a Auschwitz"),
  duel("ritmo", "cem-anos-de-solidao", "Sete gerações em uma cidade mágica, sem pressa", "o-codigo-da-vinci", "Um assassinato no Louvre e uma corrida contra o tempo"),
  duel("ritmo", "o-nome-da-rosa", "Mortes em um mosteiro, com calma e latim", "a-garota-no-trem", "Ela viu algo pela janela do trem. Ou não viu"),
  duel("ritmo", "o-senhor-dos-aneis", "Uma jornada longa por um mundo inteiro", "jogos-vorazes", "Vinte e quatro jovens entram na arena, um sai"),
  duel("ritmo", "meditacoes", "Um imperador conversa consigo mesmo", "habitos-atomicos", "Pequenas mudanças para começar hoje"),
  duel("gancho", "a-hora-da-estrela", "Quem é Macabéa, que ninguém enxerga", "e-nao-sobrou-nenhum", "Dez pessoas em uma ilha, e uma delas mata"),
  duel("gancho", "a-menina-que-roubava-livros", "Uma menina, um pai e livros roubados na guerra", "os-homens-que-nao-amavam-as-mulheres", "Um desaparecimento sem resposta há quarenta anos"),
  duel("gancho", "a-guerra-dos-tronos", "Muita gente, muitos lados e nenhum santo", "mistborn", "Um bando planeja roubar um imperador imortal"),
  duel("gancho", "minha-historia", "A vida de Michelle Obama contada por ela", "armas-germes-e-aco", "Por que uns povos conquistaram outros"),
  duel("busca", "o-pequeno-principe", "Um menino, uma rosa e o que importa", "sapiens", "Setenta mil anos de humanidade em um livro"),
  duel("busca", "o-peregrino", "Um homem larga tudo e caminha até a cidade celestial", "cristianismo-puro-e-simples", "As razões da fé, explicadas em conversa"),
  duel("busca", "toda-poesia", "Versos curtos que ficam na cabeça", "o-mundo-de-sofia", "A história da filosofia em cartas misteriosas"),
  duel("busca", "a-culpa-e-das-estrelas", "Leve lenço", "rapido-e-devagar", "Por que a sua cabeça se engana"),
  duel("epoca", "dom-casmurro", "Traiu ou não traiu? A dúvida tem mais de cem anos", "torto-arado", "Duas irmãs, uma faca e o sertão da Bahia"),
  duel("epoca", "dracula", "O conde em cartas e diários", "a-paciente-silenciosa", "Ela atirou no marido e nunca mais falou"),
  duel("epoca", "admiravel-mundo-novo", "Um mundo feliz demais, imaginado em 1932", "perdido-em-marte", "Esquecido em Marte, com batatas e bom humor"),
  duel("epoca", "como-fazer-amigos-e-influenciar-pessoas", "Conselhos de 1936 que ainda circulam", "a-psicologia-financeira", "Dinheiro tem mais a ver com comportamento"),
];

export const DUELS_PER_GAME = 8;
/** Um palpite guardado, com o vencedor na frente. */
export const pickOf = (winner: string, loser: string) => `${winner}>${loser}`;
export const readPick = (pick: string) => {
  const [winner = "", loser = ""] = pick.split(">");
  return { winner, loser };
};
const same = (d: Duel, winner: string, loser: string) => d.sides.some((s) => s.id === winner) && d.sides.some((s) => s.id === loser) && winner !== loser;

/** Só palpites que existem, um por duelo. O mais novo vale. */
export function cleanPicks(picks: unknown): string[] {
  if (!Array.isArray(picks)) return [];
  const all = picks.map(String);
  return DUELS.flatMap((d) => all.filter((p) => { const { winner, loser } = readPick(p); return same(d, winner, loser); }).slice(-1));
}

/** Para que lado do eixo foi o palpite: -1 esquerda, 1 direita. */
export function pickSide(pick: string): { axis: AxisKey; side: -1 | 1 } | null {
  const { winner, loser } = readPick(pick);
  const found = DUELS.find((d) => same(d, winner, loser));
  return found ? { axis: found.axis, side: found.sides[0].id === winner ? -1 : 1 } : null;
}

/** Os duelos desta partida: um de cada eixo e mais dois, os que mais têm a ver com o que a pessoa já tocou. Os já jogados ficam para o fim. */
export function chooseDuels(books: LovedBook[], loved: string[], picks: string[], genres: string[] = []): Duel[] {
  const chosen = books.filter((b) => loved.includes(b.id));
  const near = (d: Duel) =>
    d.sides.reduce((sum, s) => {
      const book = books.find((b) => b.id === s.id);
      // Se um dos dois já é amado, o duelo não ensina nada.
      if (!book || loved.includes(s.id)) return sum - 10;
      return sum + Math.min(3, chosen.filter((c) => c.genre === book.genre).length) + (genres.includes(book.genre) ? 0.5 : 0);
    }, 0) - (picks.some((p) => { const { winner, loser } = readPick(p); return same(d, winner, loser); }) ? 50 : 0);
  // A ordem da lista desempata.
  const ranked = DUELS.map((d) => ({ d, points: near(d) })).sort((a, b) => b.points - a.points).map((r) => r.d);
  const first = AXES.map((a) => ranked.find((d) => d.axis === a.key)!);
  return [...first, ...ranked.filter((d) => !first.includes(d)).slice(0, DUELS_PER_GAME - first.length)];
}
