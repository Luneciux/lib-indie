import { parseLoose } from "./ai-json";
import { ANSWERS, cleanAnswers, cleanExtras, QUESTIONS, type Answers, type Extra } from "./review-score";

/** Como a IA cria perguntas pelo que a pessoa contou, a do app ou a de fora. */
export const EXTRA_RULES = [
  'Em "perguntas", crie de 3 a 5 perguntas novas para a pessoa, sobre o que ela contou: um personagem, uma cena, uma comparação ou um incômodo que ela citou.',
  `- Cada uma precisa poder ser respondida com ${ANSWERS.map((a) => `"${a}"`).join(", ")}, e "${ANSWERS.at(-1)}" tem que significar que ela gostou mais do livro. Certo: "A amizade dos dois convenceu você?". Errado: "O meio cansou você?".`,
  "- Pergunte o que ela deixou em aberto. Não repita o que ela já respondeu com clareza, não conte nada da história que ela não contou e não pergunte de coisas que ela não citou.",
  "- Curtas, com até 100 caracteres, falando com a pessoa como \"você\".",
  `- Cada uma no formato {"sobre": "final", "texto": "A última cena valeu a espera?"}, com "sobre" sendo uma destas: ${QUESTIONS.map((q) => q.id).join(", ")}.`,
];

/** As perguntas novas dentro da resposta da IA. */
export const extrasIn = (data: unknown): Extra[] => {
  const { perguntas } = (data && typeof data === "object" ? data : {}) as { perguntas?: unknown };
  if (!Array.isArray(perguntas)) return [];
  return cleanExtras(perguntas.map((q: { sobre?: unknown; texto?: unknown } | null) => ({ about: q?.sobre, text: q?.texto })));
};

/** Texto que a pessoa cola na IA que preferir para ela virar a opinião em respostas. */
export function reviewPrompt(book: { title: string; author: string }, comment: string): string {
  const name = `"${book.title}"${book.author ? `, de ${book.author}` : ""}`;
  return `Li o livro ${name} e quero registrar o que achei.

${
  comment.trim()
    ? `Esta é a minha opinião:\n<opiniao>\n${comment.trim()}\n</opiniao>`
    : "A minha opinião vem em um áudio ou em um texto, junto com esta mensagem ou na próxima. Se eu ainda não mandei, só peça a minha opinião e espere."
}

Com a minha opinião em mãos, responda só com um bloco de código JSON, sem nenhum texto antes ou depois, neste formato:

{"texto": "O que eu achei, em primeira pessoa", ${QUESTIONS.map((q, i) => `"${q.id}": ${i === 2 ? "null" : 4}`).join(", ")}, "perguntas": [{"sobre": "final", "texto": "A última cena valeu a espera?"}]}

Regras:
- "texto": o que eu disse, com as minhas palavras e sem inventar nada. No máximo 1500 caracteres.
- As outras chaves são números de 1 a 5 (${ANSWERS.map((a, i) => `${i + 1} = ${a}`).join(", ")}):
${QUESTIONS.map((q) => `  - "${q.id}": ${q.text}`).join("\n")}
- Use só o que eu disse. Se eu não falei do assunto, use null.

${EXTRA_RULES.join("\n")}
A pessoa sou eu.`;
}

/** Lê a resposta da IA mesmo com texto em volta. Null se não houver avaliação nela. */
export function parseReview(answer: string): { comment: string; answers: Answers; questions: Extra[] } | null {
  const data = parseLoose(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
  if (!data || typeof data !== "object") return null;
  const { texto } = data as { texto?: unknown };
  const comment = typeof texto === "string" ? texto.trim().slice(0, 4000) : "";
  const answers = cleanAnswers(data);
  const questions = extrasIn(data);
  return comment || Object.keys(answers).length || questions.length ? { comment, answers, questions } : null;
}
