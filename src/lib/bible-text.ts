// O texto da Bíblia Livre, lido no aparelho. Os arquivos saem de scripts/biblia-livre.mjs, um por livro.
import { BIBLE, bibleBook, type BibleBook } from "./bible";

/** *palavra* foi posta pelos tradutores, e ^ marca uma nota. */
export type Verse = { n: number | string; text: string; notes: string[]; /** Abre parágrafo. */ opens: boolean };
export type ChapterText = { title?: string; verses: Verse[] };
type Raw = { title?: string; verses: [number | string, string | [string, ...string[]], 1?][] }[];

export const TRANSLATION = "Bíblia Livre";
/** Os livros que o leitor tem: os 66. */
export const READABLE = BIBLE.filter((b) => b.part !== "deutero");
export const isReadable = (book: string) => READABLE.some((b) => b.id === book);

export const parseBook = (raw: Raw): ChapterText[] =>
  raw.map((c) => ({
    title: c.title,
    verses: c.verses.map(([n, v, opens]) => {
      const [text, ...notes] = typeof v === "string" ? [v] : v;
      return { n, text: text!, notes, opens: Boolean(opens) };
    }),
  }));

const books = new Map<string, Promise<ChapterText[]>>();
/** Baixa um livro uma vez só. Se falhar, a próxima tentativa começa de novo. */
export function loadBook(id: string) {
  let book = books.get(id);
  if (!book) {
    book = fetch(`/textos/biblia-livre/${id}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`Texto ${id}: ${r.status}`);
      return parseBook((await r.json()) as Raw);
    });
    book.catch(() => books.delete(id));
    books.set(id, book);
  }
  return book;
}

/** O número em que o versículo começa: "18-19" começa no 18. */
export const numberOf = (v: Verse) => Number.parseInt(String(v.n), 10);
/** Só as palavras, para copiar, ouvir e buscar. */
export const plain = (text: string) => text.replace(/[*^]/g, "");

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export type Place = { book: string; chapter: number };
/** "João 3.16", "1 co 13", "sl 23": o livro pode vir pela metade. */
export function findPlace(text: string): (Place & { verse?: number }) | null {
  const found = fold(text).trim().match(/^([123]?\s*[a-z]+(?:\s+[a-z]+)*)\.?\s*(\d+)?(?:\s*[.:,]\s*(\d+))?$/);
  if (!found) return null;
  const name = found[1]!.replace(/\s+/g, "");
  const named = (b: BibleBook) => fold(b.name).replace(/\s+/g, "");
  // "jo" é João para quase todo mundo, e "jó" também chega aqui sem acento: com acento, é o livro de Jó.
  const book =
    (/^\s*jó/i.test(text.normalize("NFC")) && name === "jo" ? bibleBook("jo") : name === "jo" ? bibleBook("joao") : undefined) ??
    READABLE.find((b) => named(b) === name) ??
    READABLE.find((b) => b.id === name) ??
    (name.length > 1 ? READABLE.find((b) => named(b).startsWith(name)) : undefined);
  const chapter = Number(found[2] ?? 1);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  return { book: book.id, chapter, ...(found[3] && { verse: Number(found[3]) }) };
}

export type Hit = Place & { verse: Verse };
/** Os versículos com todas as palavras, sem ligar para acento. */
export function searchText(text: string, all: { book: string; chapters: ChapterText[] }[]): Hit[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return all.flatMap(({ book, chapters }) =>
    chapters.flatMap((c, i) =>
      c.verses.filter((v) => {
        const line = fold(plain(v.text));
        return words.every((w) => line.includes(w));
      }).map((verse) => ({ book, chapter: i + 1, verse })),
    ),
  );
}

/** O capítulo vizinho, passando de um livro para outro. */
export function neighbor({ book, chapter }: Place, by: 1 | -1): Place | null {
  const at = READABLE.findIndex((b) => b.id === book);
  const next = chapter + by;
  if (next >= 1 && next <= READABLE[at]!.chapters) return { book, chapter: next };
  const other = READABLE[at + by];
  return other ? { book: other.id, chapter: by > 0 ? 1 : other.chapters } : null;
}
