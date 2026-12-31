import { sameWork, titleKey } from "./title";

/** Um livro que já está na minha casa, meu ou de quem mora comigo. */
export type OwnedBook = { id: string; title: string; author: string; owner: string; isMine: boolean; coverUrl?: string | null };

type Work = { title: string; author: string };

/** O título inteiro, sem o artigo do começo. */
export const whole = (title: string) => titleKey(title.replace(/^(o|a|os|as|um|uma|the)\s+/i, ""));
/** Também sem o subtítulo. */
const main = (title: string) => whole(title.split(/\s*[:(]|\s+[-–—]\s+/)[0]!);

/** O mesmo livro que já está em casa. */
export const findSame = (book: Work, owned: OwnedBook[]) => {
  const same = owned.filter((o) => sameWork(book, o));
  return same.find((o) => o.isMine) ?? same[0];
};

/**
 * Um livro parecido, que a pessoa confere: só o artigo muda, um dos dois não traz o subtítulo, ou o autor é outro.
 * Dois subtítulos diferentes são dois livros, como os volumes de uma série.
 */
export function findNear<T extends Work>(book: Work, owned: T[]): T | undefined {
  const [mine, short] = [whole(book.title), main(book.title)];
  if (!mine) return undefined;
  return owned.find((o) => whole(o.title) === mine || (short && short === whole(o.title)) || main(o.title) === mine);
}
