import { sameBook } from "./book-search";
import { likedGenres } from "./genres";
import type { Db } from "@/db";
import { getMarks, type Mark } from "./book-taste";
import { LOVED, likeness } from "./loved-books";
import { GENRE_TRAITS } from "./reader-traits";
import { buildReader } from "./reader-type";
import type { ShelfItem } from "./shelf-filter";
import { sameWriter } from "./shelf-groups";
import { getMyReads } from "./reading";
import { getShelfItems } from "./shelf-items";
import { inSelection, inTune, markedItem, readSignal, type MyRead } from "./suggestions";
import { getTaste, type Taste } from "./taste";
import { groupWorks, sameWork, titleKey } from "./title";
import { getWishes, type WishPlace } from "./wishes";

// As fileiras de livros do perfil de leitor: pelo gosto que a pessoa contou e pelos livros que ela tem.

export type RowBook = { title: string; author: string; coverUrl: string | null; genre: string; why: string; place: WishPlace; href?: string; /** Já está em Quero ler. */ wanted: boolean; /** Já tocou em "Mais assim". */ more: boolean };
export type Row = { id: string; title: string; books: RowBook[] };

type Item = Pick<ShelfItem, "id" | "title" | "author" | "coverUrl" | "genre" | "themes" | "withWhom" | "score" | "addedAt" | "isMine" | "houseId">;
export type RowsInput = { items: Item[]; reads: MyRead[]; taste: Taste | null; marks: Mark[]; wishes: { title: string; author: string }[]; houseId: string | null };

export async function getRowsInput(db: Db, userId: string): Promise<RowsInput> {
  const [{ items, members }, reads, taste, marks, wishes] = await Promise.all([getShelfItems(db, userId), getMyReads(db, userId), getTaste(db, userId), getMarks(db, userId), getWishes(db, [userId])]);
  return { items, reads, taste, marks, wishes, houseId: members.find((m) => m.id === userId)?.houseId ?? null };
}

const ROWS = 4;
const [FEWEST, MOST] = [3, 8];
/** Quantos do mesmo autor cabem em uma fileira. */
const PER_AUTHOR = 3;
/** Nota que vira "Porque você gostou de". */
const GREAT = 80;
/** Menos que isto é coincidência: um assunto solto em comum, por exemplo. */
const NEAR = 1;

type Book = { title: string; author: string; genre: string; themes: string[]; style?: string };
type Found = { book: Book; row: RowBook; lean: number; mine: boolean };

const withStyle = (b: { title: string; author: string; genre: string; themes: string[] }): Book => {
  const known = inSelection(b);
  return { title: b.title, author: b.author, genre: b.genre || known?.genre || "", themes: b.themes.length ? b.themes : (known?.themes ?? []), style: known?.style };
};

/** Os livros que podem aparecer: os da família que ainda não li e os da seleção que ninguém tem. */
function prepare({ items, reads, taste, marks, wishes, houseId }: RowsInput) {
  const pairs = new Map<string, boolean>();
  const writers = (a: string, b: string) => {
    const key = `${a}|${b}`;
    if (!pairs.has(key)) pairs.set(key, sameWriter(a, b));
    return pairs.get(key)!;
  };
  const near = (a: Book, b: Book) => likeness(a, b, writers(a.author, b.author));
  const read = new Set(reads.map((r) => r.bookId));
  const hidden = marks.filter((m) => !m.more);
  const no = hidden.map((m) => withStyle(markedItem(m, items)));
  const reader = buildReader({ genres: likedGenres(taste), loved: taste?.loved ?? null, picks: taste?.picks ?? null, pace: taste?.pace ?? "" }, readSignal(items, reads));
  const works = groupWorks(items);
  const loved = LOVED.filter((b) => taste?.loved?.includes(b.id));
  const flags = (b: { title: string; author: string }) => ({ wanted: wishes.some((w) => sameWork(w, b)), more: marks.some((m) => m.more && sameWork(m, b)) });
  /** O clima do livro, e o que pesa contra ele por parecer com o que ela recusou. */
  const lean = (b: Book, traits = inSelection(b)?.traits ?? GENRE_TRAITS[b.genre]) => (traits && !reader.empty ? inTune(reader.traits, traits) * 2 : 0) - no.reduce((sum, n) => sum + near(n, b) * 0.3, 0);

  const pool: Found[] = [];
  for (const copies of works) {
    if (copies.some((c) => read.has(c.id)) || [...hidden, ...loved].some((h) => sameBook(h, copies[0]!))) continue;
    const home = copies.filter((c) => c.isMine || (houseId !== null && c.houseId === houseId));
    const best = home.find((c) => !c.withWhom) ?? copies.find((c) => !c.withWhom) ?? home[0] ?? copies[0]!;
    const book = withStyle(best);
    pool.push({ book, lean: lean(book), mine: copies.some((c) => c.isMine), row: { title: best.title, author: best.author, coverUrl: best.coverUrl ?? copies.find((c) => c.coverUrl)?.coverUrl ?? null, genre: book.genre, why: "", place: home.length ? "casa" : "familia", href: `/livro/${best.id}`, ...flags(best) } });
  }
  const here = new Set([...works.map((w) => w[0]!), ...hidden].map((x) => inSelection(x)?.id));
  for (const b of LOVED) {
    if (loved.includes(b) || here.has(b.id)) continue;
    pool.push({ book: b, lean: lean(b, b.traits), mine: false, row: { title: b.title, author: b.author, coverUrl: b.coverUrl, genre: b.genre, why: "", place: "fora", ...flags(b) } });
  }
  return { pool, near, writers, works, loved, read };
}

/** O que os dois têm em comum, em poucas palavras. */
const shared = (a: Book, b: Book, author: boolean) => {
  if (author) return "Do mesmo autor";
  if (a.style && a.style === b.style) return a.style;
  const theme = a.themes.find((t) => b.themes.includes(t));
  return theme && a.genre !== b.genre ? `Também fala de ${theme.toLowerCase()}` : b.genre;
};

type Ready = ReturnType<typeof prepare>;

/** Os melhores de uma conta, sem deixar um autor só tomar a fileira. */
function best({ pool, writers }: Ready, shown: string[], points: (f: Found) => { points: number; why: string } | null, most = MOST): RowBook[] {
  const row: RowBook[] = [];
  const ranked = pool
    .filter((f) => !shown.includes(titleKey(f.row.title)))
    .flatMap((f) => {
      const p = points(f);
      return p ? [{ ...f.row, why: p.why, points: p.points + f.lean }] : [];
    })
    .filter((b) => b.points > 0)
    .sort((a, b) => b.points - a.points || a.title.localeCompare(b.title, "pt-BR"));
  for (const { points: _, ...b } of ranked) {
    if (row.length === most) break;
    if (row.filter((r) => writers(r.author, b.author)).length < PER_AUTHOR) row.push(b);
  }
  return row;
}

const like = (ready: Ready, seed: Book, shown: string[], most?: number) =>
  best(ready, shown, ({ book }) => {
    const points = sameBook(seed, book) ? 0 : ready.near(seed, book);
    return points >= NEAR ? { points, why: shared(seed, book, ready.writers(seed.author, book.author)) } : null;
  }, most);

/** Para o toque em "Mais assim": alguns parecidos que ainda não estão na tela. */
export const moreLike = (input: RowsInput, book: { title: string; author: string; genre: string }, shown: string[], most = 3) =>
  like(prepare(input), withStyle(markedItem({ ...book, key: "", more: true }, input.items)), shown, most);

/** day muda os livros que puxam as fileiras, para o perfil não ser igual todo dia. */
export function readerRows(input: RowsInput, day = Math.floor(Date.now() / 86_400_000)): Row[] {
  const { taste, marks, items, reads } = input;
  const ready = prepare(input);
  const turn = <T>(all: T[]) => all.map((_, i) => all[(i + day) % all.length]!);
  const rows: Row[] = [];
  const shown: string[] = [];
  const add = (id: string, title: string, books: RowBook[]) => {
    if (books.length < FEWEST || rows.length === ROWS) return false;
    rows.push({ id, title, books });
    shown.push(...books.map((b) => titleKey(b.title)));
    return true;
  };

  const [asked] = marks.filter((m) => m.more);
  const mine = ready.works.filter((w) => w.some((c) => c.isMine)).map((w) => withStyle(w.find((c) => c.isMine)!));
  const scores = new Map(reads.map((r) => [r.bookId, r.score]));
  const great = ready.works.filter((w) => w.some((c) => (scores.get(c.id) ?? 0) >= GREAT)).map((w) => withStyle(w[0]!)).filter((b) => !ready.loved.some((l) => sameBook(l, b)));
  const seeds = [...turn(ready.loved).map((b) => ({ b: b as Book, title: `Porque você ama ${b.title}` })), ...turn(great).map((b) => ({ b, title: `Porque você gostou de ${b.title}` }))];
  /** A próxima fileira puxada por um livro de que ela gosta. */
  const because = () => {
    while (seeds.length) {
      const { b, title } = seeds.shift()!;
      if (add(`amado:${titleKey(b.title)}`, title, like(ready, b, shown))) return;
    }
  };

  if (asked) add("mais", `Mais como ${asked.title}`, like(ready, withStyle(markedItem(asked, items)), shown));
  because();
  // Cada livro da estante puxa um pouco. Valem os três mais parecidos, para a estante grande não embolar tudo.
  if (mine.length)
    add("estante", "Parecidos com os da sua estante", best(ready, shown, ({ book, mine: own }) => {
      if (own) return null;
      const close = mine.map((m) => ({ m, points: ready.near(m, book) })).filter((x) => x.points >= NEAR).sort((a, b) => b.points - a.points).slice(0, 3);
      return close[0] ? { points: close.reduce((sum, c) => sum + c.points, 0), why: ready.writers(close[0].m.author, book.author) ? `Do mesmo autor de ${close[0].m.title}` : `Parecido com ${close[0].m.title}` } : null;
    }));
  const told = [...new Set([...ready.loved.map((b) => b.style), ...likedGenres(taste)])];
  const counts = new Map<string, number>();
  for (const b of mine) if (b.genre && b.genre !== "Outros") counts.set(b.genre, (counts.get(b.genre) ?? 0) + 1);
  const kinds = told.length ? told : [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
  for (const kind of turn(kinds)) if (add(`estilo:${kind}`, `Mais de ${kind}`, best(ready, shown, ({ book }) => (book.style === kind || book.genre === kind ? { points: 3, why: book.style ?? book.genre } : null)))) break;
  while (rows.length < ROWS && seeds.length) because();
  return rows;
}

/** As capas da seleção que abrem as perguntas: as que ela tem na estante e as parecidas com elas. */
export function startCovers(items: Item[], owned = 3, similar = 6): string[] {
  const mine = groupWorks(items.filter((i) => i.isMine)).map((w) => withStyle(w[0]!));
  if (!mine.length) return [];
  const have = LOVED.filter((b) => mine.some((m) => sameBook(m, b)));
  const near = LOVED.filter((b) => !have.includes(b))
    .map((b) => ({ b, points: mine.map((m) => likeness(m, b, sameWriter(m.author, b.author))).sort((x, y) => y - x).slice(0, 3).reduce((sum, p) => sum + p, 0) }))
    .filter((x) => x.points >= NEAR)
    .sort((x, y) => y.points - x.points);
  return [...have.slice(0, owned), ...near.slice(0, similar).map((x) => x.b)].map((b) => b.id);
}
