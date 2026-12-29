import { openLibraryCover } from "./covers";
import { olSearch, sameBook, type OpenLibraryDoc } from "./book-search";
import { classify } from "./genres";
import { formatScore } from "./review-score";
import type { ShelfItem } from "./shelf-filter";
import { sameWriter } from "./shelf-groups";
import { LOVED } from "./loved-books";
import type { Taste } from "./taste";
import { groupWorks } from "./title";

/** O que já li ou estou lendo. A nota é a minha, se avaliei. */
export type MyRead = { bookId: string; score: number | null };

type Item = Pick<ShelfItem, "id" | "title" | "author" | "coverUrl" | "genre" | "themes" | "withWhom" | "score" | "addedAt">;
export type NextRead = Pick<Item, "id" | "title" | "author" | "coverUrl"> & { why: string };

/** Os livros que a pessoa tocou no perfil de leitor, como se ela tivesse lido e dado nota alta. */
const lovedItems = (taste: Taste | null): Item[] =>
  LOVED.filter((b) => taste?.loved?.includes(b.id)).map(({ id, title, author, genre, themes }) => ({ id: `amado:${id}`, title, author, genre, themes, coverUrl: null, withWhom: null, score: null, addedAt: 0 }));

const GOOD = 70;
const BAD = 50;

/** O quanto uma obra diz sobre o nosso gosto, de 0 a 1. A minha nota manda; sem ela, vale a da família. */
function liking(copies: Item[], mine: Map<string, number | null>) {
  const read = copies.map((c) => mine.get(c.id)).find((s) => s !== undefined);
  if (typeof read === "number") return read >= GOOD ? read / 100 : 0;
  const family = copies.find((c) => c.score !== null)?.score ?? null;
  if (family !== null && family >= GOOD) return (family / 100) * 0.6;
  // Lido sem nota conta um pouco.
  return read === null && !(family !== null && family < BAD) ? 0.5 : 0;
}

function countEach(names: string[]) {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}

/**
 * Livros que já estão nas casas da família e ainda não li, dos que mais combinam com a gente aos mais novos.
 * Contam as minhas notas, as da família e o que mais tem nas estantes.
 */
export function nextReads(items: Item[], reads: MyRead[], taste: Taste | null = null): NextRead[] {
  const mine = new Map(reads.map((r) => [r.bookId, r.score]));
  const works = groupWorks(items);
  const liked = works.flatMap((copies) => {
    const weight = liking(copies, mine);
    return weight ? [{ book: copies[0]!, weight, me: copies.some((c) => mine.has(c.id)) }] : [];
  });
  liked.push(...lovedItems(taste).filter((l) => !liked.some((x) => sameBook(x.book, l))).map((book) => ({ book, weight: 0.9, me: true })));
  const genres = countEach(works.map((w) => w[0]!.genre));

  const ranked = works
    .filter((copies) => !copies.some((c) => mine.has(c.id)) && copies.some((c) => !c.withWhom))
    .map((copies) => {
      const book = copies.find((c) => !c.withWhom)!;
      const reasons = liked.filter((l) => !copies.includes(l.book) && !sameBook(l.book, book)).map(({ book: l, weight, me }) => {
        const author = sameWriter(l.author, book.author);
        const genre = Boolean(book.genre) && l.genre === book.genre;
        const themes = book.themes.filter((t) => l.themes.includes(t)).length;
        return {
          points: weight * ((author ? 4 : 0) + (genre ? 1.5 : 0) + themes * 0.7),
          why: author ? `Do mesmo autor de ${l.title}` : me ? `Combina com ${l.title}` : `Combina com ${l.title}, de que a família gostou`,
        };
      });
      const score = copies.find((c) => c.score !== null)?.score ?? null;
      if (score !== null && score >= GOOD) reasons.push({ points: score / 25, why: `Nota ${formatScore(score)} na família` });
      const others = works.filter((w) => w !== copies && sameWriter(w[0]!.author, book.author)).length;
      if (others) reasons.push({ points: Math.min(others, 5) * 0.4, why: `A família tem ${others + 1} livros de ${book.author}` });
      const share = book.genre ? genres.get(book.genre)! / works.length : 0;
      if (share >= 0.1) reasons.push({ points: share * 1.5, why: `${book.genre}, que a família tem bastante` });
      // O que a pessoa contou no perfil de leitor.
      const loved = taste?.authors.find((a) => sameWriter(a, book.author));
      if (loved) reasons.push({ points: 3, why: `De ${book.author}, que você ama` });
      if (taste?.genres.includes(book.genre)) reasons.push({ points: 1.2, why: `${book.genre}, que você gosta de ler` });
      const theme = book.themes.filter((t) => taste?.themes.includes(t));
      if (theme.length) reasons.push({ points: theme.length * 0.6, why: `Fala de ${theme[0]!.toLowerCase()}, como você gosta` });
      const best = reasons.reduce((a, b) => (b.points > a.points ? b : a), { points: 0, why: "Esperando você na estante" });
      const sum = reasons.reduce((total, r) => total + r.points, 0);
      // O que a família não gostou vai para o fim.
      return { points: score !== null && score < BAD ? -1 : sum, book, coverUrl: copies.find((c) => c.coverUrl)?.coverUrl ?? null, why: best.why };
    })
    .sort((a, b) => b.points - a.points || b.book.addedAt - a.book.addedAt);

  // O segundo livro do mesmo autor perde força, para a fileira não ser de um autor só.
  const authors: { name: string; times: number }[] = [];
  return ranked
    .map((r) => {
      const seen = authors.find((a) => sameWriter(a.name, r.book.author));
      if (!seen) authors.push({ name: r.book.author, times: 1 });
      return { ...r, points: r.points > 0 && seen ? r.points * 0.5 ** seen.times++ : r.points };
    })
    .sort((a, b) => b.points - a.points || b.book.addedAt - a.book.addedAt)
    .map(({ book: { id, title, author }, coverUrl, why }) => ({ id, title, author, coverUrl, why }));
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

/** O que a família mais tem e mais gostou: autores ou gêneros em ordem de peso, com o melhor livro de cada um. */
function favorites(works: Item[][], reads: MyRead[], name: (book: Item) => string, same: (a: string, b: string) => boolean) {
  const mine = new Map(reads.map((r) => [r.bookId, r.score]));
  const found: { name: string; weight: number; best: string; top: number }[] = [];
  for (const copies of works) {
    const key = name(copies[0]!);
    const score = copies.map((c) => mine.get(c.id)).find((s) => typeof s === "number") ?? copies.find((c) => c.score !== null)?.score ?? null;
    // Livro de que não gostamos não puxa outros.
    if (!key || (score !== null && score < BAD)) continue;
    const weight = 1 + liking(copies, mine) * 2;
    const known = found.find((f) => same(f.name, key));
    if (!known) found.push({ name: key, weight, best: copies[0]!.title, top: weight });
    else {
      known.weight += weight;
      if (weight > known.top) [known.top, known.best] = [weight, copies[0]!.title];
    }
  }
  return found.sort((a, b) => b.weight - a.weight);
}

/** Põe na frente o que a pessoa disse que gosta, mesmo que ainda não tenha nenhum livro assim. */
function withTaste(found: ReturnType<typeof favorites>, chosen: string[], same: (a: string, b: string) => boolean) {
  const all = found.map((f) => ({ ...f, said: chosen.some((c) => same(c, f.name)) }));
  const missing = chosen.filter((c) => !found.some((f) => same(c, f.name))).map((name) => ({ name, weight: 0, best: "", top: 0, said: true }));
  return [...all, ...missing].map((f) => (f.said ? { ...f, weight: f.weight + 4 } : f)).sort((a, b) => b.weight - a.weight);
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

const PAGE = 14;
/** De quantos autores e gêneros cada página traz livros. */
const [AUTHORS, GENRES] = [3, 2];
const PAGES = 8;

/**
 * Livros que ninguém da família tem: dos autores e gêneros de que ela mais gosta, os mais procurados em português.
 * Cada página soma os próximos autores e gêneros. A conta é a mesma desde a primeira, então nada se repete.
 */
export async function toBuy(items: Item[], reads: MyRead[], page = 0, day = Math.floor(Date.now() / 86_400_000), taste: Taste | null = null): Promise<{ books: ToBuy[]; more: boolean }> {
  const loved = lovedItems(taste);
  const works = [...groupWorks(items), ...loved.filter((l) => !items.some((x) => sameBook(x, l))).map((l) => [l])];
  reads = [...reads, ...loved.map((l) => ({ bookId: l.id, score: 90 }))];
  const authors = withTaste(favorites(works, reads, (b) => b.author.split(",")[0]!.trim(), sameWriter), taste?.authors ?? [], sameWriter);
  const genres = withTaste(favorites(works, reads, (b) => (SUBJECTS[b.genre] ? b.genre : ""), (a, b) => a === b), (taste?.genres ?? []).filter((g) => SUBJECTS[g]), (a, b) => a === b);
  const quoted = (text: string) => `"${text.replace(/["\\]/g, " ")}"`;
  const turn = <T>(all: T[]) => all.map((_, i) => all[(i + day) % all.length]!);
  const fresh = (docs: OpenLibraryDoc[]) => inPortuguese(docs).filter((b) => ![...items, ...loved].some((x) => sameBook(x, b)));

  const rounds = Math.min(PAGES, Math.max(Math.ceil(authors.length / AUTHORS), Math.ceil(genres.length / GENRES)));
  const ask = (round: number) =>
    Promise.allSettled([
      ...authors.slice(round * AUTHORS, (round + 1) * AUTHORS).map(async ({ name, best, said }) =>
        fresh(await olSearch(`author:${quoted(name)} language:por`, 12))
          .filter((b) => sameWriter(name, b.author))
          .slice(0, 6)
          .map((b) => ({ ...b, why: said ? `De ${b.author}, que você ama` : `Do mesmo autor de ${best}` })),
      ),
      ...genres.slice(round * GENRES, (round + 1) * GENRES).map(async ({ name, said }) =>
        // Muda a ordem todo dia, para não mostrar sempre os mesmos.
        // "fiction" pega quase tudo no catálogo: em Romance, só vale o que o app também chamaria assim.
        turn(fresh((await olSearch(`subject:${quoted(SUBJECTS[name]!)} language:por`, 60)).filter((d) => name !== "Romance" || classify(d.subject ?? []).genre === name))).map((b) => ({
          ...b,
          why: said ? `${name}, que você gosta de ler` : `${name}, como os da família`,
        })),
      ),
    ]);

  const picked: ToBuy[] = [];
  let sources: ToBuy[][] = [];
  /** Um de cada fonte por vez, para misturar autores e gêneros. */
  const pick = (most: number) => {
    const until = picked.length + most;
    while (picked.length < until && sources.length) {
      for (const source of sources) {
        const book = source.shift();
        if (book && picked.length < until && !picked.some((x) => sameBook(x, book))) picked.push(book);
        else if (book && picked.length >= until) source.unshift(book);
      }
      sources = sources.filter((s) => s.length);
    }
  };
  const wanted = (page + 1) * PAGE;
  let round = 0;
  // As páginas anteriores já estão na memória do servidor: pede todas juntas.
  let answers = await Promise.all(Array.from({ length: Math.min(rounds, page + 1) }, (_, i) => ask(i)));
  while (answers.length) {
    if (answers.flat().every((a) => a.status === "rejected")) throw new Error("O catálogo não respondeu.");
    for (const answer of answers) {
      sources = [...answer.flatMap((a) => (a.status === "fulfilled" && a.value.length ? [a.value] : [])), ...sources];
      pick(PAGE);
      round++;
    }
    answers = picked.length < wanted && round < rounds ? [await ask(round)] : [];
  }
  if (round >= rounds) pick(Math.max(0, wanted - picked.length));
  return { books: picked.slice(page * PAGE, wanted), more: picked.length > wanted || round < rounds || sources.length > 0 };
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
