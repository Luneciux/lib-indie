import { parseLoose } from "./ai-json";
import { cleanGenre, cleanThemes, GENRES, THEMES } from "./genres";
import { titleKey } from "./title";

export type ImportedBook = { title: string; author: string; sure: boolean; genre: string; themes: string[] };

/** Texto que a pessoa cola, junto com a foto, na IA que preferir. */
export const SHELF_PROMPT = `Esta é a foto da minha estante. Liste os livros físicos que aparecem nela, da esquerda para a direita e de cima para baixo.

Responda só com um bloco de código JSON, sem nenhum texto antes ou depois, neste formato:

[
  {"titulo": "Dom Casmurro", "autor": "Machado de Assis", "genero": "Romance", "temas": ["Amor", "Brasil"], "certeza": true},
  {"titulo": "Vidas Secas", "autor": "", "genero": "Romance", "temas": ["Família", "Vida no campo"], "certeza": false}
]

Regras:
- "titulo": como está na lombada, com maiúsculas e acentos normais. Inclua o número do volume, se houver.
- "autor": o autor. Se não der para ler, complete só se você reconhecer o livro com segurança. Senão, deixe "".
- "genero": um destes, ou "" se não souber: ${GENRES.join(", ")}.
- "temas": até 4 destes, ou []: ${THEMES.join(", ")}.
- "certeza": false quando a lombada estiver cortada, borrada ou difícil de ler.
- Um item para cada exemplar. Ignore o que não for livro e o que não der para ler.
- Liste todos os livros, sem resumir nem parar no meio.`;

export const MAX_IMPORT = 200;

export class ImportError extends Error {}

const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 300) : "");

function toBook(item: unknown): ImportedBook | null {
  if (typeof item === "string") return text(item) ? { title: text(item), author: "", sure: true, genre: "", themes: [] } : null;
  if (typeof item !== "object" || item === null) return null;
  const fields = item as Record<string, unknown>;
  const title = text(fields.titulo ?? fields["título"] ?? fields.title);
  if (!title) return null;
  return {
    title,
    author: text(fields.autor ?? fields.author),
    genre: cleanGenre(text(fields.genero ?? fields["gênero"] ?? fields.genre)),
    themes: cleanThemes(Array.isArray(fields.temas) ? fields.temas.map(text) : []),
    sure: (fields.certeza ?? fields.sure) !== false,
  };
}

const SMALL = new Set(["de", "da", "do", "dos", "das", "e", "von", "van", "del", "la"]);

/** "Machado de Assis" parece nome de gente. "A Pedra Filosofal" não. */
const isName = (value: string) => {
  const words = value.split(/\s+/);
  const names = words.filter((w) => !SMALL.has(w));
  return names.length >= 2 && words.length <= 6 && !/^(o|a|os|as|um|uma)\s|\d/i.test(value) && names.every((w) => /^\p{Lu}/u.test(w));
};

/** Uma lista escrita à mão ou colada: um livro por linha, com o autor depois de um traço, se houver. */
export function parseTitles(source: string): ImportedBook[] {
  const books = source.split(/\r?\n/).flatMap((raw) => {
    // Tira o marcador do começo: "-", "•", "[ ]", "1.", "2)".
    const line = raw.trim().replace(/^(?:[-–—*•·]\s*)?(?:\[[ xX]?\]\s*)?(?:\d{1,3}\s*[.)]\s+)?/, "").replace(/^["“]|["”][,;]?$|[,;]$/g, "").trim();
    if (!titleKey(line)) return [];
    const cut = line.match(/^(.+?)(?:\t+|\s*;\s*|\s*\|\s*)(.+)$/) ?? line.match(/^(.+)\s+[-–—]\s+(.+)$/);
    const [title, author] = cut && (!/\s[-–—]\s/.test(cut[0]) || isName(cut[2]!)) ? [cut[1]!, cut[2]!] : [line, ""];
    return [{ title: text(title), author: text(author), sure: true, genre: "", themes: [] }];
  });
  if (!books.length) throw new ImportError("Escreva um título por linha.");
  if (books.length > MAX_IMPORT) throw new ImportError(`Adicione no máximo ${MAX_IMPORT} livros por vez.`);
  return books;
}

/** Lê a resposta da IA mesmo que venha com texto ou marcação em volta do JSON. */
export function parseShelf(answer: string): ImportedBook[] {
  const start = answer.search(/\[\s*[\]{"“]/);
  if (start < 0) throw new ImportError("Não achei a lista de livros nesse texto. Copie a resposta inteira da IA e cole aqui.");
  const end = answer.lastIndexOf("]");
  const data = end > start ? parseLoose(answer.slice(start, end + 1)) : undefined;
  if (!Array.isArray(data))
    throw new ImportError("A lista veio cortada ou com erro. Peça para a IA responder de novo, só com o JSON completo.");
  const books = data.map(toBook).filter((b) => b !== null);
  if (data.length > 0 && books.length === 0)
    throw new ImportError("A lista veio sem os títulos. Confira se você enviou o prompt junto com a foto.");
  if (books.length > MAX_IMPORT)
    throw new ImportError(`Importe no máximo ${MAX_IMPORT} livros por vez. Tente uma foto por prateleira.`);
  return books;
}
