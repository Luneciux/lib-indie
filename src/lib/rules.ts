// O que vale ponto em uma disputa. Quem cria escolhe o que conta e quanto vale cada coisa.

type Counts = { dias: number; metas: number; capitulos: number; biblia: number; paginas: number; minutos: number; livros: number; acertos: number; avaliacoes: number; resenhas: number };
/** Resenha mais curta do que isso não vale ponto nem badge. */
export const ESSAY_MIN = 200;
type Rule = { id: string; label: string; about?: string; points: number; one: string; many: string; of: keyof Counts };

export const RULES = [
  { id: "pagina", label: "Página lida", about: "", points: 1, one: "página", many: "páginas", of: "paginas" },
  { id: "livro", label: "Livro terminado", about: "Sai de Estou lendo para Já li", points: 50, one: "livro", many: "livros", of: "livros" },
  { id: "dia", label: "Dia com leitura", about: "", points: 10, one: "dia", many: "dias", of: "dias" },
  { id: "minuto", label: "Minuto lido", about: "", points: 1, one: "minuto", many: "minutos", of: "minutos" },
  { id: "meta", label: "Meta do dia batida", about: "A meta de um livro, uma vez por dia", points: 20, one: "meta", many: "metas", of: "metas" },
  { id: "capitulo", label: "Capítulo lido", about: "", points: 5, one: "capítulo", many: "capítulos", of: "capitulos" },
  { id: "biblia", label: "Capítulo da Bíblia", about: "Marcado como lido no dia, na Bíblia ou em um plano", points: 5, one: "capítulo da Bíblia", many: "capítulos da Bíblia", of: "biblia" },
  { id: "quiz", label: "Acerto no quiz", about: "De livros terminados no período", points: 10, one: "acerto", many: "acertos", of: "acertos" },
  { id: "avaliacao", label: "Livro avaliado", about: "Uma vez por livro, feita no período", points: 10, one: "avaliação", many: "avaliações", of: "avaliacoes" },
  { id: "resenha", label: "Resenha escrita", about: `Uma por livro, com ${ESSAY_MIN} letras ou mais`, points: 30, one: "resenha", many: "resenhas", of: "resenhas" },
] as const satisfies readonly Rule[];
export type RuleId = (typeof RULES)[number]["id"];
export type Rules = Partial<Record<RuleId, number>>;

/** A Bíblia guarda 0 quando a disputa escolheu não contar. Sem nada guardado, a disputa é de antes desta regra, e os capítulos da Bíblia contam junto com os outros. */
export const countsBibleApart = (rules: Rules) => rules.biblia !== undefined;

export const DEFAULT_RULES: Rules = { livro: 50, dia: 10, meta: 20, capitulo: 5 };
/** As primeiras disputas guardavam só uma medida. */
const OLD: Record<string, Rules> = { pontos: DEFAULT_RULES, dias: { dia: 1 }, minutos: { minuto: 1 }, paginas: { pagina: 1 }, livros: { livro: 1 } };

/** Os pontos têm até duas casas depois da vírgula. Arredondar evita que a soma de 0,1 em 0,1 desfaça um empate. */
export const cents = (value: number) => Math.round(value * 100) / 100;

/** O que a pessoa digitou, com vírgula ou ponto. */
export const readPoints = (text: string) => (text.trim() ? Number(text.trim().replace(",", ".")) : NaN);

/** Null quando nada vale ponto ou algum valor não serve. */
export function cleanRules(input: Partial<Record<string, number>>): Rules | null {
  const rules = Object.fromEntries(RULES.filter((r) => input[r.id] !== undefined).map((r) => [r.id, input[r.id]!]));
  const values = Object.entries(rules);
  return values.some(([, v]) => v) && values.every(([id, v]) => cents(v) === v && v >= (id === "biblia" ? 0 : 0.01) && v <= 1000) ? rules : null;
}

export const rulesOf = (c: { metric: string; rules: Partial<Record<string, number>> | null }): Rules => (c.rules && cleanRules(c.rules)) ?? OLD[c.metric] ?? DEFAULT_RULES;

const inRules = (rules: Rules, counts: Counts): Counts => (countsBibleApart(rules) ? counts : { ...counts, capitulos: counts.capitulos + counts.biblia, biblia: 0 });

export function scoreBy(rules: Rules, all: Counts) {
  const counts = inRules(rules, all);
  return cents(RULES.reduce((sum, r) => sum + (rules[r.id] ?? 0) * counts[r.of], 0));
}

/** Quando só uma coisa conta e vale 1, o placar fala dela: "320 páginas". */
export function unitOf(rules: Rules) {
  const used = RULES.filter((r) => rules[r.id]);
  return used.length === 1 && rules[used[0]!.id] === 1 ? { one: used[0]!.one, many: used[0]!.many } : { one: "ponto", many: "pontos" };
}

/** "3 dias, 120 páginas". Vazio quando o placar já diz isso. */
export function detailOf(rules: Rules, all: Counts) {
  if (unitOf(rules).one !== "ponto") return "";
  const counts = inRules(rules, all);
  return RULES.filter((r) => rules[r.id] && counts[r.of]).map((r) => `${counts[r.of].toLocaleString("pt-BR")} ${counts[r.of] === 1 ? r.one : r.many}`).join(", ");
}

/** "Página lida vale 0,25; livro terminado vale 50" */
export const rulesText = (rules: Rules) => {
  const text = RULES.filter((r) => rules[r.id]).map((r) => `${r.label[0]!.toLowerCase()}${r.label.slice(1)} vale ${rules[r.id]!.toLocaleString("pt-BR")}`).join("; ");
  return text[0]!.toUpperCase() + text.slice(1);
};
