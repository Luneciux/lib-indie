import { openLibraryCover } from "./covers";
import { olSearch, sameBook, type OpenLibraryDoc } from "./book-search";
import { classify } from "./genres";
import { formatScore } from "./review-score";
import type { ShelfItem } from "./shelf-filter";
import { groupWorks, sameAuthor } from "./title";

/** O que já li ou estou lendo. A nota é a minha, se avaliei. */
export type MyRead = { bookId: string; score: number | null };

type Item = Pick<ShelfItem, "id" | "title" | "author" | "coverUrl" | "genre" | "themes" | "withWhom" | "score" | "addedAt">;
export type NextRead = Pick<Item, "id" | "title" | "author" | "coverUrl"> & { why: string };

const GOOD = 70;
const byAuthor = (a: string, b: string) => Boolean(a && b) && sameAuthor(a, b);

/** Livros que já estão em casa e ainda não li, dos que mais combinam comigo aos mais novos. */
export function nextReads(items: Item[], reads: MyRead[], limit = 8): NextRead[] {
  const done = new Map(reads.map((r) => [r.bookId, r]));
  const works = groupWorks(items);
  const liked = works.flatMap((copies) => {
    const read = copies.map((c) => done.get(c.id)).find((r) => r !== undefined);
    // Lido sem nota conta um pouco. Nota baixa não puxa livro parecido.
    const weight = !read ? 0 : read.score === null ? 0.5 : read.score >= GOOD ? read.score / 100 : 0;
    return weight ? [{ book: copies[0]!, weight }] : [];
  });

  return works
    .filter((copies) => !copies.some((c) => done.has(c.id)) && copies.some((c) => !c.withWhom))
    .map((copies) => {
      const book = copies.find((c) => !c.withWhom)!;
      const reasons = liked.map(({ book: l, weight }) => {
        const author = byAuthor(l.author, book.author);
        const genre = Boolean(book.genre) && l.genre === book.genre;
        const themes = book.themes.filter((t) => l.themes.includes(t)).length;
        return {
          points: weight * ((author ? 4 : 0) + (genre ? 1.5 : 0) + themes * 0.7),
          why: author ? `Do mesmo autor de ${l.title}` : `Combina com ${l.title}`,
        };
      });
      if (book.score !== null && book.score >= GOOD)
        reasons.push({ points: book.score / 25, why: `Nota ${formatScore(book.score)} na família` });
      const best = reasons.reduce((a, b) => (b.points > a.points ? b : a), { points: 0, why: "Esperando você na estante" });
      const { id, title, author } = book;
      const coverUrl = copies.find((c) => c.coverUrl)?.coverUrl ?? null;
      return { points: reasons.reduce((sum, r) => sum + r.points, 0), added: book.addedAt, id, title, author, coverUrl, why: best.why };
    })
    .sort((a, b) => b.points - a.points || b.added - a.added)
    .slice(0, limit)
    .map(({ points: _, added: __, ...book }) => book);
}

/** Como o Open Library chama cada gênero do app. */
const SUBJECTS: Record<string, string> = {
  Quadrinhos: "comics",
  Infantojuvenil: "juvenile fiction",
  Religião: "christian life",
  Culinária: "cooking",
  Negócios: "business",
  Autoajuda: "self-help",
  "Biografia e memórias": "biography",
  Fantasia: "fantasy",
  "Ficção científica": "science fiction",
  Terror: "horror",
  "Suspense e policial": "thriller",
  Poesia: "poetry",
  Teatro: "drama",
  "Contos e crônicas": "short stories",
  Romance: "fiction",
  História: "history",
  Ciência: "science",
  Filosofia: "philosophy",
  Psicologia: "psychology",
  Arte: "art",
  Sociedade: "social conditions",
};

/** Do que mais tenho e gostei: nomes em ordem de peso. */
function favorites(works: Item[][], reads: MyRead[], name: (book: Item) => string) {
  const score = new Map(reads.map((r) => [r.bookId, r.score]));
  const weights = new Map<string, number>();
  for (const copies of works) {
    const key = name(copies[0]!);
    const mine = copies.map((c) => score.get(c.id)).find((s) => s !== undefined && s !== null);
    // Livro de que não gostei não puxa outros.
    if (key && !(mine !== undefined && mine !== null && mine < 50))
      weights.set(key, (weights.get(key) ?? 0) + 1 + (mine && mine >= GOOD ? 2 : 0));
  }
  return [...weights].sort((a, b) => b[1] - a[1]).map(([key]) => key);
}

export type ToBuy = { title: string; author: string; coverUrl: string; why: string };

/** Só edições em português e com capa, com o título delas. */
export const inPortuguese = (docs: OpenLibraryDoc[]) =>
  docs.flatMap((d) => {
    const edition = d.editions?.docs?.[0];
    const cover = edition?.cover_i || d.cover_i;
    if (!edition?.title || !edition.language?.includes("por") || !cover) return [];
    return [{ title: edition.title, author: d.author_name?.[0] ?? "", coverUrl: openLibraryCover(cover) }];
  });

/** Livros que ninguém aqui tem: dos autores e gêneros de que mais gostamos, os mais procurados em português. */
export async function toBuy(items: Item[], reads: MyRead[], day = Math.floor(Date.now() / 86_400_000), limit = 14): Promise<ToBuy[]> {
  const works = groupWorks(items);
  const authors = favorites(works, reads, (b) => b.author.split(",")[0]!.trim()).slice(0, 3);
  const genres = favorites(works, reads, (b) => (SUBJECTS[b.genre] ? b.genre : "")).slice(0, 2);
  const quoted = (text: string) => `"${text.replace(/["\\]/g, " ")}"`;
  const turn = <T>(all: T[]) => all.map((_, i) => all[(i + day) % all.length]!);

  const fresh = (docs: OpenLibraryDoc[]) => inPortuguese(docs).filter((b) => !items.some((x) => sameBook(x, b)));

  const answers = await Promise.allSettled([
    ...authors.map(async (author) =>
      fresh(await olSearch(`author:${quoted(author)} language:por`, 12))
        .filter((b) => byAuthor(author, b.author))
        .slice(0, 6)
        .map((b) => ({ ...b, why: `De ${author}, que você tem` })),
    ),
    ...genres.map(async (genre) =>
      // Muda a ordem todo dia, para não mostrar sempre os mesmos.
      // "fiction" pega quase tudo no catálogo: em Romance, só vale o que o app também chamaria assim.
      turn(fresh((await olSearch(`subject:${quoted(SUBJECTS[genre]!)} language:por`, 60)).filter((d) => genre !== "Romance" || classify(d.subject ?? []).genre === genre))).map((b) => ({ ...b, why: `${genre}, como os seus` })),
    ),
  ]);
  if (answers.length && answers.every((a) => a.status === "rejected")) throw new Error("O catálogo não respondeu.");
  const found = answers.map((a) => (a.status === "fulfilled" ? a.value : []));

  const picked: ToBuy[] = [];
  // Um de cada fonte por vez, para misturar autores e gêneros.
  for (let i = 0; i < Math.max(0, ...found.map((f) => f.length)); i++)
    for (const source of found) {
      const book = source[i];
      if (!book || picked.length >= limit) continue;
      if (!picked.some((x) => sameBook(x, book))) picked.push(book);
    }
  return picked;
}

/** Buscas prontas nas lojas. O app não ganha nada com elas. */
export function stores({ title, author }: { title: string; author: string }) {
  const words = `${title} ${author}`.trim();
  const query = encodeURIComponent(words);
  return [
    { name: "Amazon", hint: "Novos e digitais", url: `https://www.amazon.com.br/s?k=${query}&i=stripbooks` },
    { name: "Estante Virtual", hint: "Usados, de sebos", url: `https://www.estantevirtual.com.br/busca?q=${query}` },
    { name: "Mercado Livre", hint: "Novos e usados", url: `https://lista.mercadolivre.com.br/${encodeURIComponent(`livro ${words}`.replace(/[^\p{L}\p{N}]+/gu, "-"))}` },
  ];
}
