export const MAX_TITLE = 150;
export const MAX_BODY = 12_000;

/** Como a IA escreve a resenha, a do app ou a de fora. */
export const essayRules = [
  "- Em primeira pessoa, em português do Brasil, com o jeito de falar e as opiniões da pessoa.",
  "- Use só o que ela contou. Não invente fatos, cenas, nomes nem opiniões, e não complete com o que você sabe do livro.",
  "- Tire repetições e vícios de fala, e ponha as ideias em ordem.",
  "- De 2 a 6 parágrafos, conforme o quanto ela contou. Se contou pouco, escreva pouco.",
  "- Se ela contou o final ou uma surpresa da história, deixe de fora.",
  "- Um título curto, que diga o que ela achou, e não só o nome do livro.",
  "- Texto simples, sem negrito, listas, emojis nem hashtags.",
];

/** Texto para a pessoa levar a uma IA de fora, quando a do app está parada ou desligada. */
export const essayPrompt = (book: { title: string; author: string }, notes: string) => `Li o livro "${book.title}"${book.author ? `, de ${book.author}` : ""} e quero uma resenha de blog com a minha opinião.

${
  notes.trim()
    ? `Isto é o que eu achei:\n<opiniao>\n${notes.trim()}\n</opiniao>`
    : "O que eu achei vem em um áudio ou em um texto, junto com esta mensagem ou na próxima. Se eu ainda não mandei, só peça e espere."
}

Escreva como se fosse eu:
${essayRules.join("\n")}

Responda só com a resenha: o título na primeira linha, uma linha em branco e depois o texto.`;

/** Separa o título do texto na resposta colada. Sem uma primeira linha curta, é tudo texto. */
export function parseEssay(answer: string): { title: string; body: string } | null {
  const text = answer.replace(/^```\w*\n?|```\s*$/g, "").trim();
  if (!text) return null;
  const [first = "", ...rest] = text.split("\n");
  const title = first.replace(/^[#*\s"“]+|[*\s"”]+$/g, "").replace(/^t[íi]tulo:\s*/i, "");
  const body = rest.join("\n").trim();
  return body && title && title.length <= MAX_TITLE ? { title, body: body.slice(0, MAX_BODY) } : { title: "", body: text.slice(0, MAX_BODY) };
}
