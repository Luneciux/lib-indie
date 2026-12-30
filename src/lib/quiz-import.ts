import { parseLoose } from "./ai-json";
import { quizPrompt, QUIZ_SIZE, type Chapter } from "./quiz-score";

/** Uma pergunta ainda em rascunho, antes de publicar. */
export type Draft = { pergunta: string; certa: string; erradas: string[] };

/** O pedido que a pessoa leva a uma IA de fora. */
export const quizAsk = (book: { title: string; author: string }, chapter: (Chapter & { total: number }) | null) =>
  [
    quizPrompt(book, "", chapter ? { list: [{ number: chapter.number, name: chapter.name }], total: chapter.total } : undefined),
    "Se você consegue pesquisar na internet, confira as respostas antes.",
    "Responda só com um bloco de código JSON, sem nenhum texto antes ou depois.",
  ].join("\n");

const text = (value: unknown, most: number) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, most) : "");
const between = (source: string, open: string, close: string) => source.slice(source.indexOf(open), source.lastIndexOf(close) + 1);

/** Lê a resposta colada, mesmo com texto em volta. Lista vazia: a IA não conhece o livro. Null: não é uma resposta de quiz. */
export function parseQuiz(answer: string): Draft[] | null {
  const data = parseLoose(between(answer, "{", "}")) ?? parseLoose(between(answer, "[", "]"));
  const { perguntas, capitulos } = (data && typeof data === "object" ? data : {}) as { perguntas?: unknown; capitulos?: unknown };
  const list = Array.isArray(data) ? data : (perguntas ?? (Array.isArray(capitulos) ? capitulos.flatMap((c: { perguntas?: unknown } | null) => c?.perguntas ?? []) : null));
  if (!Array.isArray(list)) return null;
  // Uma resposta que falta fica em branco, para a pessoa completar.
  return list.slice(0, QUIZ_SIZE).flatMap((q: { pergunta?: unknown; certa?: unknown; erradas?: unknown } | null) => {
    const pergunta = text(q?.pergunta, 300);
    const wrong: unknown[] = Array.isArray(q?.erradas) ? q.erradas : [];
    return pergunta ? [{ pergunta, certa: text(q?.certa, 160), erradas: [0, 1, 2].map((i) => text(wrong[i], 160)) }] : [];
  });
}
