import { parseLoose } from "./ai-json";
import { findNear, findSame, whole } from "./owned";
import { sameAuthor, sameWork } from "./title";

/** Mais que isso em uma folha e as letras ficam pequenas demais para a IA. */
export const COVERS_PER_SHEET = 6;

export type SeenCover = { title: string; author: string };
type Item = { id: string; title: string; author: string };

/** O que a IA leu em cada foto, na ordem das fotos. Null onde ela não conseguiu ler. */
export function parseCovers(answer: string, count: number): (SeenCover | null)[] {
  const seen = Array<SeenCover | null>(count).fill(null);
  const data = parseLoose(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1)) as { capas?: unknown } | undefined;
  if (!Array.isArray(data?.capas)) return seen;
  for (const item of data.capas as ({ numero?: unknown; titulo?: unknown; autor?: unknown } | null)[]) {
    const index = Number(item?.numero) - 1;
    if (!(index in seen) || typeof item?.titulo !== "string" || !item.titulo.trim()) continue;
    seen[index] = { title: item.titulo.trim(), author: typeof item.autor === "string" ? item.autor.trim() : "" };
  }
  return seen;
}

/** O livro sem capa que é o da foto. Quando só o subtítulo muda pode ser outro da série, e a pessoa confirma. */
export function bookOfCover<T extends Item>(cover: SeenCover | null, books: T[]): { book: T; sure: boolean } | null {
  if (!cover) return null;
  const mine = books.filter((b) => sameAuthor(b.author, cover.author)).map((b) => ({ ...b, owner: "", isMine: true }));
  const found = findSame(cover, mine) ?? findNear(cover, mine);
  const book = books.find((b) => b.id === found?.id);
  return book ? { book, sure: whole(book.title) === whole(cover.title) } : null;
}

/** Todos os exemplares do mesmo livro. */
export const copiesOf = <T extends Item>(book: Item, books: T[]) => books.filter((b) => sameWork(b, book));
