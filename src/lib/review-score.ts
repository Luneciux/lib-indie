/** Perguntas da avaliação. A nota sai das respostas, e as de peso maior contam mais. */
export const QUESTIONS = [
  { id: "geral", text: "No geral, quanto você gostou?", weight: 3 },
  { id: "historia", text: "A história, ou o assunto, prendeu você?", weight: 1 },
  { id: "personagens", text: "Os personagens convenceram?", weight: 1 },
  { id: "escrita", text: "Gostou do jeito que foi escrito?", weight: 1 },
  { id: "ritmo", text: "O ritmo foi bom, sem cansar?", weight: 1 },
  { id: "final", text: "E o final, agradou?", weight: 1 },
  { id: "recomenda", text: "Você recomendaria para alguém da família?", weight: 2 },
] as const;

export const ANSWERS = ["Não", "Pouco", "Mais ou menos", "Bastante", "Muito"] as const;

export type Answers = Record<string, number>;

/** Pergunta que a IA fez pelo que a pessoa contou. about é a pergunta fixa que ela substitui, e dá o peso. */
export type Extra = { id: string; text: string; about: string };

const MOST_EXTRAS = 5;

/** Só perguntas com texto e com um assunto conhecido. O id sai daqui, nunca da IA. */
export const cleanExtras = (input: unknown): Extra[] =>
  (Array.isArray(input) ? input : [])
    .flatMap((q: unknown) => {
      const { text, about } = (q && typeof q === "object" ? q : {}) as Record<string, unknown>;
      const clean = typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
      return clean && clean.length <= 200 && QUESTIONS.some((known) => known.id === about) ? [{ text: clean, about: about as string }] : [];
    })
    .slice(0, MOST_EXTRAS)
    .map((q, i) => ({ id: `ia${i + 1}`, ...q }));

/** O que a tela pergunta, na ordem. Com perguntas da IA, das fixas só ficam a geral e as que a fala já respondeu, no fim, para conferir. */
export function questionsFor(answers: Answers, extras: Extra[]): { id: string; text: string }[] {
  if (!extras.length) return [...QUESTIONS];
  return [...QUESTIONS.filter((q) => q.id === "geral" && !answers[q.id]), ...extras, ...QUESTIONS.filter((q) => answers[q.id])];
}

/** Cada pergunta respondida com a resposta em palavras. */
export const answeredIn = (answers: Answers, extras: Extra[]) =>
  [...QUESTIONS, ...extras].filter((q) => answers[q.id]).map((q) => ({ id: q.id, text: q.text, answer: ANSWERS[answers[q.id]! - 1]! }));

/** Só perguntas conhecidas, com resposta de 1 a 5. */
export const cleanAnswers = (input: unknown, extras: Extra[] = []): Answers => {
  const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return Object.fromEntries(
    [...QUESTIONS, ...extras].flatMap(({ id }) => {
      const value = Number(given[id]);
      return Number.isInteger(value) && value >= 1 && value <= 5 ? [[id, value]] : [];
    }),
  );
};

/** Nota de 0 a 100. Pergunta pulada não conta, e várias sobre o mesmo assunto dividem o peso dele. */
export function scoreFrom(answers: Answers, extras: Extra[] = []): number | null {
  const given = QUESTIONS.flatMap(({ id, weight }) => {
    const values = [id, ...extras.filter((e) => e.about === id).map((e) => e.id)].flatMap((key) => answers[key] ?? []);
    return values.length ? [{ weight, value: values.reduce((sum, n) => sum + n, 0) / values.length }] : [];
  });
  if (!given.length) return null;
  const weight = given.reduce((sum, q) => sum + q.weight, 0);
  const total = given.reduce((sum, q) => sum + q.weight * (q.value - 1) * 25, 0);
  return Math.round(total / weight);
}

/** Opinião sem nota não conta. */
export function average(all: (number | null)[]) {
  const scores = all.filter((n) => n !== null);
  return scores.length ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length) : null;
}

/** 84 vira "8,4", e 100 vira "10". */
export const formatScore = (score: number) => (score / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
