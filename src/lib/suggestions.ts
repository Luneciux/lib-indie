import { openLibraryCover } from "./covers";
import { olSearch, sameBook, type OpenLibraryDoc } from "./book-search";
import { classify, likedGenres } from "./genres";
import { formatScore } from "./review-score";
import type { ShelfItem } from "./shelf-filter";
import { sameWriter } from "./shelf-groups";
import { LOVED, type LovedBook } from "./loved-books";
import { GENRE_TRAITS, readPick, type Traits } from "./reader-traits";
import { buildReader, type ReadSignal } from "./reader-type";
import type { Mark } from "./book-taste";
import type { Taste } from "./taste";
import { groupWorks, titleKey } from "./title";

/** O que já li ou estou lendo. A nota é a minha, se avaliei. */
export type MyRead = { bookId: string; score: number | null };

type Item = Pick<ShelfItem, "id" | "title" | "author" | "coverUrl" | "genre" | "themes" | "withWhom" | "score" | "addedAt">;
export type NextRead = Pick<Item, "id" | "title" | "author" | "coverUrl"> & { why: string; /** O motivo é o gosto da pessoa, e não só estar na estante. */ fits: boolean };

/** Os livros que a pessoa tocou no perfil de leitor, como se ela tivesse lido e dado nota alta. */
const lovedItems = (taste: Taste | null): Item[] =>
  LOVED.filter((b) => taste?.loved?.includes(b.id)).map(({ id, title, author, genre, themes }) => ({ id: `amado:${id}`, title, author, genre, themes, coverUrl: null, withWhom: null, score: null, addedAt: 0 }));

/** O livro que ela escolheu em um duelo de capas: interessa, mas ainda não provou que agrada. */
const pickedItems = (taste: Taste | null) => {
  const winners = (taste?.picks ?? []).map((p) => readPick(p).winner);
  return LOVED.filter((b) => winners.includes(b.id) && !taste?.loved?.includes(b.id));
};

/** Um livro da estante que está na seleção traz de lá o estilo e o clima. */
export const inSelection = (() => {
  const byStart = new Map<string, LovedBook[]>();
  for (const b of LOVED) byStart.set(titleKey(b.title).slice(0, 2), [...(byStart.get(titleKey(b.title).slice(0, 2)) ?? []), b]);
  return (book: { title: string; author: string }) => byStart.get(titleKey(book.title).slice(0, 2))?.find((b) => sameBook(b, book));
})();

/** Um livro marcado nas sugestões, com o gênero e os assuntos que a estante ou a seleção sabem dele. */
export function markedItem(mark: Mark, items: Item[]): Item {
  const known = items.find((i) => sameBook(i, mark)) ?? inSelection(mark);
  return { id: `marcado:${mark.key}`, title: mark.title, author: mark.author, genre: known?.genre || mark.genre, themes: known?.themes ?? [], coverUrl: null, withWhom: null, score: null, addedAt: 0 };
}

const GOOD = 70;
const BAD = 50;
/** Um "Não é pra mim" segura os parecidos bem menos que um livro lido e reprovado. */
const MILD = 0.4;

/** O que as minhas leituras dizem do meu gosto. O que não agradou não conta. */
export function readSignal(items: Item[], reads: MyRead[]): ReadSignal {
  const mine = new Map(reads.map((r) => [r.bookId, r.score]));
  const signal: ReadSignal = { count: 0, genres: {}, known: {} };
  for (const copies of groupWorks(items)) {
    if (!copies.some((c) => mine.has(c.id))) continue;
    signal.count++;
    const score = copies.map((c) => mine.get(c.id)).find((s) => typeof s === "number") ?? null;
    const weight = score === null ? 0.5 : score >= GOOD ? score / 80 : score >= BAD ? 0.3 : 0;
    if (!weight) continue;
    const known = copies.map(inSelection).find((b) => b);
    if (known) signal.known[known.id] = weight;
    else if (copies[0]!.genre && copies[0]!.genre !== "Outros") signal.genres[copies[0]!.genre] = (signal.genres[copies[0]!.genre] ?? 0) + weight;
  }
  return signal;
}

/** De -1 a 1: o quanto o clima, o ritmo e o resto do livro batem com o gosto da pessoa. */
export const inTune = (reader: number[], book: Traits) => reader.reduce((sum, v, i) => sum + (v * book[i]!) / 2, 0) / reader.length;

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
export function nextReads(items: Item[], reads: MyRead[], taste: Taste | null = null, marks: Mark[] = []): NextRead[] {
  const mine = new Map(reads.map((r) => [r.bookId, r.score]));
  const works = groupWorks(items);
  const liked = works.flatMap((copies) => {
    const weight = liking(copies, mine);
    return weight ? [{ book: copies[0]!, weight, me: copies.some((c) => mine.has(c.id)) }] : [];
  });
  liked.push(...lovedItems(taste).filter((l) => !liked.some((x) => sameBook(x.book, l))).map((book) => ({ book, weight: 0.9, me: true })));
  liked.push(...pickedItems(taste).filter((p) => !liked.some((x) => sameBook(x.book, p))).map((b) => ({ book: { ...b, coverUrl: null, withWhom: null, score: null, addedAt: 0 }, weight: 0.4, me: true })));
  liked.push(...marks.filter((m) => m.more && !liked.some((x) => sameBook(x.book, m))).map((m) => ({ book: markedItem(m, items), weight: 0.7, me: true })));
  const hidden = marks.filter((m) => !m.more);
  // Livro que li e não gostei segura os parecidos.
  const disliked = works.filter((copies) => copies.some((c) => (mine.get(c.id) ?? 100) < BAD)).map((copies) => ({ book: copies[0]!, weight: 1 }));
  disliked.push(...hidden.map((m) => ({ book: markedItem(m, items), weight: MILD })));
  const reader = taste || reads.length ? buildReader({ loved: null, picks: null, pace: "", ...taste, genres: likedGenres(taste) }, readSignal(items, reads)).traits : null;
  const genres = countEach(works.map((w) => w[0]!.genre));

  const ranked = works
    .filter((copies) => !copies.some((c) => mine.has(c.id)) && copies.some((c) => !c.withWhom) && !hidden.some((m) => sameBook(m, copies[0]!)))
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
      if (likedGenres(taste).includes(book.genre)) reasons.push({ points: 1.2, why: `${book.genre}, que você gosta de ler` });
      const theme = book.themes.filter((t) => taste?.themes.includes(t));
      if (theme.length) reasons.push({ points: theme.length * 0.6, why: `Fala de ${theme[0]!.toLowerCase()}, como você gosta` });
      const traits = inSelection(book)?.traits ?? GENRE_TRAITS[book.genre];
      const tune = reader && traits ? inTune(reader, traits) * 4 : 0;
      // Um motivo com nome diz mais que o clima, que só aparece quando está sozinho.
      const best = reasons.reduce((a, b) => (b.points > a.points ? b : a), tune > 0.4 ? { points: 0, why: "Tem o clima dos livros de que você gosta" } : { points: 0, why: "Esperando você na estante" });
      const against = disliked.reduce((total, { book: d, weight }) => total + weight * ((sameWriter(d.author, book.author) ? 3 : 0) + (book.genre && d.genre === book.genre ? 0.4 : 0) + book.themes.filter((t) => d.themes.includes(t)).length * 0.15), 0);
      const sum = reasons.reduce((total, r) => total + r.points, 0) - against + tune;
      // O que a família não gostou vai para o fim.
      return { points: score !== null && score < BAD ? -1 : sum, book, coverUrl: copies.find((c) => c.coverUrl)?.coverUrl ?? null, why: best.why, fits: (best.points > 0 || tune > 0.4) && sum > 0 };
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
    .map(({ book: { id, title, author }, coverUrl, why, fits }) => ({ id, title, author, coverUrl, why, fits }));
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

export type ToBuy = { title: string; author: string; coverUrl: string; why: string; genre?: string };

/** Só edições em português e com capa, com o título delas. */
export const inPortuguese = (docs: OpenLibraryDoc[]) =>
  docs.flatMap((d) => {
    const edition = d.editions?.docs?.[0];
    const cover = edition?.cover_i || d.cover_i;
    if (!edition?.title || !edition.language?.includes("por") || !cover) return [];
    return [{ title: edition.title, author: d.author_name?.[0] ?? "", coverUrl: openLibraryCover(cover) }];
  });

/** Da seleção do app, o que a família não tem e mais combina com a pessoa, com o livro que puxou cada um. */
function fromSelection(items: Item[], reads: MyRead[], taste: Taste | null, marks: Mark[]): ToBuy[] {
  const signal = readSignal(items, reads);
  const told = taste ?? { genres: [], loved: null, picks: null, pace: "" };
  const reader = buildReader(told, signal);
  const picked = pickedItems(taste).map((b) => b.id);
  const liked = LOVED.flatMap((b) => {
    const weight = told.loved?.includes(b.id) ? 1 : (signal.known[b.id] ?? (marks.some((m) => m.more && sameBook(m, b)) ? 0.8 : picked.includes(b.id) ? 0.5 : 0));
    return weight ? [{ b, weight }] : [];
  });
  return LOVED.filter((b) => !told.loved?.includes(b.id) && ![...items, ...marks.filter((m) => !m.more)].some((x) => sameBook(x, b)))
    .flatMap((b) => {
      const near = liked
        .filter((l) => l.b.id !== b.id)
        .map((l) => ({ by: l.b, points: l.weight * ((l.b.author === b.author ? 2 : 0) + (l.b.style === b.style ? 2 : 0) + (l.b.genre === b.genre ? 1 : 0) + l.b.themes.filter((t) => b.themes.includes(t)).length * 0.4) }))
        .sort((x, y) => y.points - x.points);
      const [best] = near;
      if (!best || best.points < 1) return [];
      const points = near.slice(0, 3).reduce((sum, n) => sum + n.points, 0) + inTune(reader.traits, b.traits) * 4 + (picked.includes(b.id) ? 1 : 0);
      return [{ points, book: { title: b.title, author: b.author, coverUrl: b.coverUrl, why: `${b.style}, como ${best.by.title}`, genre: b.genre } }];
    })
    .sort((a, b) => b.points - a.points)
    .slice(0, SELECTED)
    .map((f) => f.book);
}

const PAGE = 14;
/** Quantos livros da seleção entram, somando todas as páginas. */
const SELECTED = 12;
/** De quantos autores e gêneros cada página traz livros. */
const [AUTHORS, GENRES] = [3, 2];
const PAGES = 8;

/**
 * Livros que ninguém da família tem: dos autores e gêneros de que ela mais gosta, os mais procurados em português.
 * Cada página soma os próximos autores e gêneros. A conta é a mesma desde a primeira, então nada se repete.
 */
export async function toBuy(items: Item[], reads: MyRead[], page = 0, day = Math.floor(Date.now() / 86_400_000), taste: Taste | null = null, marks: Mark[] = []): Promise<{ books: ToBuy[]; more: boolean }> {
  const loved = lovedItems(taste);
  const selected = fromSelection(items, reads, taste, marks);
  const wanted = marks.filter((m) => m.more).map((m) => markedItem(m, items));
  const gone = [...items, ...loved, ...marks.filter((m) => !m.more)];
  const works = [...groupWorks(items), ...[...loved, ...wanted].filter((l) => !items.some((x) => sameBook(x, l))).map((l) => [l])];
  reads = [...reads, ...[...loved, ...wanted].map((l) => ({ bookId: l.id, score: 90 }))];
  const authors = withTaste(favorites(works, reads, (b) => b.author.split(",")[0]!.trim(), sameWriter), taste?.authors ?? [], sameWriter);
  const genres = withTaste(favorites(works, reads, (b) => (SUBJECTS[b.genre] ? b.genre : ""), (a, b) => a === b), likedGenres(taste).filter((g) => SUBJECTS[g]), (a, b) => a === b);
  const quoted = (text: string) => `"${text.replace(/["\\]/g, " ")}"`;
  const turn = <T>(all: T[]) => all.map((_, i) => all[(i + day) % all.length]!);
  const fresh = (docs: OpenLibraryDoc[]) => inPortuguese(docs).filter((b) => !gone.some((x) => sameBook(x, b)));

  const rounds = Math.min(PAGES, Math.max(Math.ceil(authors.length / AUTHORS), Math.ceil(genres.length / GENRES)));
  const ask = (round: number) =>
    Promise.allSettled([
      ...authors.slice(round * AUTHORS, (round + 1) * AUTHORS).map(async ({ name, best, said }) =>
        fresh(await olSearch(`author:${quoted(name)} language:por`, 12))
          .filter((b) => sameWriter(name, b.author))
          .slice(0, 6)
          .map((b) => ({ ...b, genre: works.find((w) => sameWriter(w[0]!.author, name))?.[0]!.genre, why: said ? `De ${b.author}, que você ama` : `Do mesmo autor de ${best}` })),
      ),
      ...genres.slice(round * GENRES, (round + 1) * GENRES).map(async ({ name, said }) =>
        // Muda a ordem todo dia, para não mostrar sempre os mesmos.
        // "fiction" pega quase tudo no catálogo: em Romance, só vale o que o app também chamaria assim.
        turn(fresh((await olSearch(`subject:${quoted(SUBJECTS[name]!)} language:por`, 60)).filter((d) => name !== "Romance" || classify(d.subject ?? []).genre === name))).map((b) => ({
          ...b,
          genre: name,
          why: said ? `${name}, que você gosta de ler` : `${name}, como os da família`,
        })),
      ),
    ]);

  const picked: ToBuy[] = [];
  let sources: ToBuy[][] = selected.length ? [selected] : [];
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
  const until = (page + 1) * PAGE;
  let round = 0;
  // As páginas anteriores já estão na memória do servidor: pede todas juntas.
  let answers = await Promise.all(Array.from({ length: Math.min(rounds, page + 1) }, (_, i) => ask(i)));
  while (answers.length) {
    if (!selected.length && answers.flat().every((a) => a.status === "rejected")) throw new Error("O catálogo não respondeu.");
    for (const answer of answers) {
      sources = [...answer.flatMap((a) => (a.status === "fulfilled" && a.value.length ? [a.value] : [])), ...sources];
      pick(PAGE);
      round++;
    }
    answers = picked.length < until && round < rounds ? [await ask(round)] : [];
  }
  if (round >= rounds) pick(Math.max(0, until - picked.length));
  return { books: picked.slice(page * PAGE, until), more: picked.length > until || round < rounds || sources.length > 0 };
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
