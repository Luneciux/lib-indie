import { cleanGenre, cleanThemes, GENRES, THEMES } from "./genres";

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

function parseJson(source: string): unknown {
  try {
    return JSON.parse(source);
  } catch {
    // Alguns apps trocam as aspas retas por curvas ao copiar.
    try {
      return JSON.parse(source.replace(/[“”]/g, '"'));
    } catch {
      return undefined;
    }
  }
}

/** Lê a resposta da IA mesmo que venha com texto ou marcação em volta do JSON. */
export function parseShelf(answer: string): ImportedBook[] {
  const start = answer.search(/\[\s*[\]{"“]/);
  if (start < 0) throw new ImportError("Não achei a lista de livros nesse texto. Copie a resposta inteira da IA e cole aqui.");
  const end = answer.lastIndexOf("]");
  const data = end > start ? parseJson(answer.slice(start, end + 1)) : undefined;
  if (!Array.isArray(data))
    throw new ImportError("A lista veio cortada ou com erro. Peça para a IA responder de novo, só com o JSON completo.");
  const books = data.map(toBook).filter((b) => b !== null);
  if (data.length > 0 && books.length === 0)
    throw new ImportError("A lista veio sem os títulos. Confira se você enviou o prompt junto com a foto.");
  if (books.length > MAX_IMPORT)
    throw new ImportError(`Importe no máximo ${MAX_IMPORT} livros por vez. Tente uma foto por prateleira.`);
  return books;
}
