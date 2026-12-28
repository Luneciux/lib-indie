import { parseLoose } from "./ai-json";
import { ANSWERS, cleanAnswers, QUESTIONS, type Answers } from "./review-score";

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

{"texto": "O que eu achei, em primeira pessoa", ${QUESTIONS.map((q, i) => `"${q.id}": ${i === 2 ? "null" : 4}`).join(", ")}}

Regras:
- "texto": o que eu disse, com as minhas palavras e sem inventar nada. No máximo 1500 caracteres.
- As outras chaves são números de 1 a 5 (${ANSWERS.map((a, i) => `${i + 1} = ${a}`).join(", ")}):
${QUESTIONS.map((q) => `  - "${q.id}": ${q.text}`).join("\n")}
- Use só o que eu disse. Se eu não falei do assunto, use null.`;
}

/** Lê a resposta da IA mesmo com texto em volta. Null se não houver avaliação nela. */
export function parseReview(answer: string): { comment: string; answers: Answers } | null {
  const data = parseLoose(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
  if (!data || typeof data !== "object") return null;
  const { texto } = data as { texto?: unknown };
  const comment = typeof texto === "string" ? texto.trim().slice(0, 4000) : "";
  const answers = cleanAnswers(data);
  return comment || Object.keys(answers).length ? { comment, answers } : null;
}
