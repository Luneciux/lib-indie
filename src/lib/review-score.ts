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

/** Só perguntas conhecidas, com resposta de 1 a 5. */
export const cleanAnswers = (input: unknown): Answers => {
  const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return Object.fromEntries(
    QUESTIONS.flatMap(({ id }) => {
      const value = Number(given[id]);
      return Number.isInteger(value) && value >= 1 && value <= 5 ? [[id, value]] : [];
    }),
  );
};

/** Nota de 0 a 100. Pergunta pulada não conta. */
export function scoreFrom(answers: Answers): number | null {
  const given = QUESTIONS.filter((q) => answers[q.id]);
  if (!given.length) return null;
  const weight = given.reduce((sum, q) => sum + q.weight, 0);
  const total = given.reduce((sum, q) => sum + q.weight * (answers[q.id]! - 1) * 25, 0);
  return Math.round(total / weight);
}

export const average = (scores: number[]) =>
  scores.length ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length) : null;

/** 84 vira "8,4", e 100 vira "10". */
export const formatScore = (score: number) => (score / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
