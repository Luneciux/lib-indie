import { LOVED } from "./loved-books";
import { AXES, GENRE_TRAITS, pickSide, readPick, type AxisKey, type Traits } from "./reader-traits";

export type Answer = { value: string; label: string };

export const PACES: Answer[] = [
  { value: "sempre", label: "Leio todo dia" },
  { value: "semana", label: "Algumas vezes por semana" },
  { value: "fases", label: "Por fases" },
  { value: "comecando", label: "Quero criar o hábito" },
];
export const SIZES: Answer[] = [
  { value: "curtos", label: "Curtinhos" },
  { value: "longos", label: "Quanto maior, melhor" },
  { value: "tanto", label: "Tanto faz" },
];
export const HABITS: Answer[] = [
  { value: "um", label: "Um livro por vez" },
  { value: "varios", label: "Vários ao mesmo tempo" },
  { value: "releio", label: "Adoro reler" },
];

/** O que a pessoa já leu, resumido para caber na tela: peso por gênero e por livro conhecido da seleção. */
export type ReadSignal = { count: number; genres: Record<string, number>; known: Record<string, number> };

type Variant = { name: string; text: string } & ({ axis: AxisKey; side: -1 | 1 } | { genre: string } | { styles: string[] });
type Kind = { key: string; name: string; text: string; tone: string; genres: string[]; variants: Variant[] };

/** Seis famílias de leitor. Dentro de cada uma, o nome muda com o que mais pesa no gosto da pessoa. */
export const KINDS: Kind[] = [
  {
    key: "mundos",
    name: "Viajante de mundos",
    text: "Você lê para sair daqui e voltar com histórias.",
    tone: "lilac",
    genres: ["Fantasia", "Ficção científica", "Quadrinhos", "Infantojuvenil"],
    variants: [
      { styles: ["Fantasia épica"], name: "Mapa aberto", text: "Se o livro abre com um mapa, você já está dentro." },
      { styles: ["Romantasia"], name: "Coração de dragão", text: "Batalha, magia e um amor impossível. Nessa ordem, ou não." },
      { styles: ["Distopia"], name: "Resistência secreta", text: "Você lê sobre futuros ruins para reconhecer os sinais." },
      { styles: ["Ficção espacial", "Robôs e futuro", "Viagem no tempo"], name: "Tripulação do amanhã", text: "Você já tem lugar marcado na próxima nave." },
      { styles: ["Mangá", "Super-heróis", "Graphic novel", "Quadrinho nacional"], name: "Alma em quadrinhos", text: "Para você, desenho e palavra contam a história juntos." },
      { axis: "clima", side: 1, name: "Mundos em ruínas", text: "Quanto mais sombrio o lugar, mais você quer conhecer." },
      { axis: "clima", side: -1, name: "Magia de bolso", text: "Você gosta de sair do mundo e voltar sorrindo." },
      { axis: "ritmo", side: 1, name: "Aventura sem freio", text: "Você vira a página antes de acabar de ler a de agora." },
    ],
  },
  {
    key: "misterio",
    name: "Detetive de poltrona",
    text: "Você desconfia de todo mundo até a última página.",
    tone: "sky",
    genres: ["Suspense e policial", "Terror"],
    variants: [
      { genre: "Terror", name: "Luz acesa a noite toda", text: "Você sabe que vai ter medo, e abre o livro mesmo assim." },
      { styles: ["Suspense psicológico"], name: "Mente sob suspeita", text: "O que mais interessa a você é o que passa na cabeça do culpado." },
      { styles: ["Detetive clássico"], name: "Lupa e chá", text: "Uma casa, um crime, doze suspeitos. Você resolve antes do fim." },
      { styles: ["Investigação"], name: "Arquivo aberto", text: "Você segue cada pista com calma, até a peça que falta." },
      { axis: "ritmo", side: 1, name: "Só mais um capítulo", text: "Você prometeu dormir cedo. Faz três capítulos." },
    ],
  },
  {
    key: "coracao",
    name: "Coração literário",
    text: "Gente, sentimentos e frases que dá vontade de sublinhar.",
    tone: "pink",
    genres: ["Romance", "Poesia", "Contos e crônicas", "Teatro"],
    variants: [
      { genre: "Poesia", name: "Verso na ponta da língua", text: "Uma linha certa vale mais que um capítulo." },
      { styles: ["Clássico brasileiro", "Brasil contemporâneo", "Contos brasileiros"], name: "Sotaque de casa", text: "As histórias daqui falam mais alto com você." },
      { styles: ["Romance de amor", "Romance jovem"], name: "Torcida pelo casal", text: "Você sabe que eles vão ficar juntos, e sofre do mesmo jeito." },
      { styles: ["Drama histórico"], name: "Lenço por perto", text: "Livro bom é o que deixa você em silêncio no fim." },
      { axis: "epoca", side: -1, name: "Alma de clássico", text: "O tempo já escolheu os seus livros, e você concorda com ele." },
      { axis: "clima", side: 1, name: "Lenço por perto", text: "Livro bom é o que deixa você em silêncio no fim." },
      { axis: "clima", side: -1, name: "Final feliz, por favor", text: "Você fecha o livro mais leve do que abriu." },
    ],
  },
  {
    key: "curiosa",
    name: "Mente curiosa",
    text: "Você fecha o livro sabendo mais do que quando abriu.",
    tone: "yellow",
    genres: ["História", "Ciência", "Filosofia", "Psicologia", "Sociedade", "Arte", "Biografia e memórias"],
    variants: [
      { genre: "História", name: "Memória do mundo", text: "Para entender hoje, você volta alguns séculos." },
      { genre: "Ciência", name: "Pergunta sem fim", text: "Cada resposta que você acha abre mais três perguntas." },
      { genre: "Filosofia", name: "Conversa com os antigos", text: "Você discute com gente que morreu há dois mil anos, e aprende." },
      { genre: "Psicologia", name: "Por dentro da cabeça", text: "Você lê para entender por que as pessoas são como são." },
      { genre: "Biografia e memórias", name: "Vidas alheias", text: "Uma vida só é pouco. Você lê as dos outros também." },
      { genre: "Sociedade", name: "Olhos abertos", text: "Você lê para enxergar o que costuma passar batido." },
      { genre: "Arte", name: "Olhar de ateliê", text: "Você repara no traço, na cor e em como tudo foi feito." },
    ],
  },
  {
    key: "pratica",
    name: "Mão na massa",
    text: "Você lê hoje para usar amanhã.",
    tone: "coral",
    genres: ["Negócios", "Autoajuda", "Culinária"],
    variants: [
      { genre: "Culinária", name: "Página suja de farinha", text: "O seu livro preferido tem mancha de molho." },
      { genre: "Negócios", name: "Cabeça de projeto", text: "Você lê com um caderno do lado e uma ideia na manga." },
      { genre: "Autoajuda", name: "Um passo por dia", text: "Você acredita em mudança pequena, feita sempre." },
    ],
  },
  {
    key: "fe",
    name: "Leitura com fé",
    text: "Os livros são parte da sua caminhada.",
    tone: "leaf",
    genres: ["Religião"],
    variants: [
      { styles: ["Teologia"], name: "Fé que pergunta", text: "Você quer crer com o coração e entender com a cabeça." },
      { styles: ["Ficção cristã"], name: "Fé em histórias", text: "Uma boa parábola ensina você mais do que um sermão." },
      { styles: ["Clássicos da fé"], name: "Raiz profunda", text: "Você caminha com quem veio séculos antes." },
      { styles: ["Vida cristã"], name: "Fé de todo dia", text: "Você lê para viver melhor a segunda-feira." },
    ],
  },
];
const PACE_TEXT: Record<string, string> = {
  sempre: "E faz isso todo dia.",
  semana: "E sempre acha um tempo na semana.",
  fases: "Quando a fase chega, ninguém segura.",
  comecando: "O hábito começa com poucas páginas por dia.",
};

/** O que cada coisa diz sobre o gosto: um livro amado diz mais que um gênero marcado. */
const LOVE = 1;
const PICK = 0.5;
const GENRE = 0.7;
const DUEL = 2;
/** Com pouca informação, os medidores ficam perto do meio. */
const DOUBT = 2;
/** Gosto real quase nunca é extremo: isto abre os medidores para a diferença aparecer. */
const SPREAD = 1.4;

type Told = { genres: string[]; loved: string[] | null; picks: string[] | null; pace: string };
export type Reader = {
  /** Falta contar alguma coisa, ou ler. */
  empty: boolean;
  name: string;
  text: string;
  tone: string;
  /** As famílias que aparecem no gosto, da maior para a menor. Somam 100. */
  mix: { name: string; tone: string; percent: number }[];
  /** De -1 (lado esquerdo) a 1 (lado direito), na ordem de AXES. */
  traits: number[];
  styles: string[];
  /** Quantos livros lidos entraram na conta. */
  reads: number;
};

/** O retrato do leitor, pelo que ele contou e pelo que já leu. Muda sozinho a cada livro terminado. */
export function buildReader(told: Told, read: ReadSignal = { count: 0, genres: {}, known: {} }): Reader {
  const weight = new Map<string, number>();
  const styles = new Map<string, number>();
  const sums = AXES.map(() => 0);
  let total = 0;
  const add = (genre: string, style: string | null, traits: Traits | undefined, w: number) => {
    if (w <= 0) return;
    weight.set(genre, (weight.get(genre) ?? 0) + w);
    if (style) styles.set(style, (styles.get(style) ?? 0) + w);
    if (!traits) return;
    // O gênero sozinho diz menos sobre o clima e o ritmo do que um livro conhecido.
    const sure = style ? w : w / 2;
    total += sure;
    traits.forEach((v, i) => (sums[i]! += (v / 2) * sure));
  };
  const books = new Map(LOVED.map((b) => [b.id, b]));
  const picks = told.picks ?? [];
  const known = new Map<string, number>(Object.entries(read.known));
  for (const p of picks) {
    const { winner } = readPick(p);
    known.set(winner, Math.max(known.get(winner) ?? 0, PICK));
  }
  for (const id of told.loved ?? []) known.set(id, Math.max(known.get(id) ?? 0, LOVE));
  for (const [id, w] of known) {
    const b = books.get(id);
    if (b) add(b.genre, b.style, b.traits, w);
  }
  for (const [genre, w] of Object.entries(read.genres)) add(genre, null, GENRE_TRAITS[genre], w);
  for (const genre of told.genres) add(genre, null, GENRE_TRAITS[genre], GENRE);

  const duels = picks.flatMap((p) => pickSide(p) ?? []);
  const traits = AXES.map((a, i) => {
    const mine = duels.filter((d) => d.axis === a.key);
    const value = (sums[i]! + mine.reduce((sum, d) => sum + d.side * DUEL, 0)) / (total + mine.length * DUEL + DOUBT);
    return Math.round(Math.max(-1, Math.min(1, value * SPREAD)) * 100) / 100;
  });

  const families = KINDS.map((kind) => ({ kind, w: kind.genres.reduce((sum, g) => sum + (weight.get(g) ?? 0), 0) }))
    .filter((f) => f.w > 0)
    // Empate fica com o grupo que tem menos gêneros, que diz mais sobre a pessoa.
    .sort((a, b) => b.w - a.w || a.kind.genres.length - b.kind.genres.length);
  const all = families.reduce((sum, f) => sum + f.w, 0);
  const pace = PACE_TEXT[told.pace];
  const base = { traits, reads: read.count, styles: [...styles].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name) };
  const [top] = families;
  if (!top) return { ...base, empty: true, name: "Página em branco", text: ["Seu gosto vai aparecer conforme você ler e avaliar.", pace].filter(Boolean).join(" "), tone: "yellow", mix: [] };

  const percents = families.map((f) => Math.floor((f.w / all) * 100));
  percents[0]! += 100 - percents.reduce((a, b) => a + b, 0);
  const mix = families.map((f, i) => ({ name: f.kind.name, tone: f.kind.tone, percent: percents[i]! })).filter((f) => f.percent > 0);

  const strength = (v: Variant) => {
    if ("axis" in v) return (traits[AXES.findIndex((a) => a.key === v.axis)]! * v.side - 0.1) * 0.9;
    const w = "genre" in v ? (weight.get(v.genre) ?? 0) : v.styles.reduce((sum, s) => sum + (styles.get(s) ?? 0), 0);
    return w / top.w;
  };
  // Só vira um nome mais específico quando ele explica boa parte do gosto.
  const best = top.kind.variants.map((v) => ({ v, s: strength(v) })).reduce((a, b) => (b.s > a.s ? b : a));
  const wide = families.length >= 4 && top.w / all < 0.4;
  const type = wide
    ? { name: "Gosto sem fronteira", text: "Tem de tudo na sua estante, e é assim que você gosta.", tone: "sky" }
    : { ...(best.s >= 0.33 ? best.v : top.kind), tone: top.kind.tone };
  return { ...base, empty: false, name: type.name, text: [type.text, pace].filter(Boolean).join(" "), tone: type.tone, mix };
}
