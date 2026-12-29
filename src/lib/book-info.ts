import { exactEdition, getJson, googleVolumes, queryFor, sameBook, type GoogleVolume, type OpenLibraryDoc } from "./book-search";
import { titleKey } from "./title";
import { firstAuthor, shorten, surname, type Passage } from "./wiki";

type Book = { title: string; author: string; isbn?: string | null };
export type BookInfo = {
  /** `exact`: é a contagem da edição da pessoa, achada pelo ISBN. */
  pages: { count: number; exact: boolean } | null;
  edition: string | null;
  synopsis: Passage | null;
};

/** Quase nunca muda, e poupa o limite gratuito dos catálogos. */
const KEEP = { next: { revalidate: 30 * 86_400 } };

const PT = /(?<!\p{L})(que|uma?|não|com|para|dos?|das?|seu|sua|pelo|pela|é|em)(?!\p{L})/giu;
const OTHER = /(?<!\p{L})(the|and|of|with|his|her|el|los|las|una|del|y|le|les|des|und|der|die)(?!\p{L})/giu;
/** Texto em português, pelas palavrinhas que toda frase tem. */
export const isPortuguese = (text: string) => (text.match(PT)?.length ?? 0) > 2 * (text.match(OTHER)?.length ?? 0);

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
/** Os catálogos misturam marcação no texto. Aqui sai texto puro. */
export const plain = (html: string) =>
  html
    .replace(/<\s*(br|\/p|\/div|\/li)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d{1,6});/g, (_, n) => (Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : ""))
    .replace(/&(\w+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

type Volume = NonNullable<GoogleVolume["volumeInfo"]>;

async function fromGoogleBooks(book: Book) {
  const [exact, others] = await Promise.all([
    book.isbn ? googleVolumes(book.isbn, 1, KEEP) : [],
    // Sem autor, o título sozinho pode ser de outro livro.
    book.author ? googleVolumes(queryFor({ title: book.title, author: firstAuthor(book.author) }), 20, KEEP) : [],
  ]);
  const mine = exact[0]?.volumeInfo;
  const found: Volume[] = others.flatMap((v) => {
    const i = v.volumeInfo;
    return i?.title && i.authors?.length && i.language?.startsWith("pt") && sameBook(book, { title: i.title, author: i.authors.join(", ") }) ? [i] : [];
  });
  // Título idêntico antes dos que têm subtítulo.
  const key = titleKey(book.title);
  const all = [...(mine ? [mine] : []), ...found.sort((a, b) => Number(titleKey(b.title!) === key) - Number(titleKey(a.title!) === key))];
  const synopsis = all.map((v) => plain(v.description ?? "")).find((t) => t.length >= 80 && isPortuguese(t));
  const counted = all.find((v) => (v.pageCount ?? 0) >= 10);
  return {
    pages: counted ? { count: counted.pageCount!, exact: counted === mine } : null,
    edition: [mine?.publisher, mine?.publishedDate?.slice(0, 4)].filter(Boolean).join(", ") || null,
    synopsis: synopsis ? { text: shorten(synopsis, 3000), source: "Google Livros", url: null } : null,
  };
}

type Work = { description?: string | { value?: string } };

async function fromOpenLibraryWork(book: Book) {
  if (!book.author) return { pages: null, synopsis: null };
  const params = new URLSearchParams({
    // Só o sobrenome: "William P. Young" está lá como "Wm. Paul Young".
    q: queryFor({ title: book.title, author: surname(firstAuthor(book.author)) }),
    fields: "key,title,author_name,number_of_pages_median,editions,editions.title,editions.language",
    lang: "pt",
    limit: "5",
  });
  const { docs = [] } = await getJson<{ docs?: (OpenLibraryDoc & { number_of_pages_median?: number })[] }>(`https://openlibrary.org/search.json?${params}`, KEEP);
  const doc = docs.find((d) => d.author_name?.length && [d.title, d.editions?.docs?.[0]?.title].some((title) => title && sameBook(book, { title, author: d.author_name!.join(", ") })));
  if (!doc?.key || !/^\/works\/OL\d+W$/.test(doc.key)) return { pages: null, synopsis: null };
  const { description } = await getJson<Work>(`https://openlibrary.org${doc.key}.json`, KEEP);
  const raw = typeof description === "string" ? description : (description?.value ?? "");
  // Lá os textos vêm em Markdown, com fontes e links depois de uma linha.
  const text = plain(raw.split(/^\s*-{4,}/m)[0]!.replace(/\(?\[([^\]]*)\](\[\d+\]|\([^)]*\))\)?/g, "$1").replace(/^\s*\[\d+\]:.*$/gm, "").replace(/\*{1,3}|(?<!\p{L})_|_(?!\p{L})/gu, ""));
  const pages = doc.number_of_pages_median ?? 0;
  return {
    pages: pages >= 10 ? { count: pages, exact: false } : null,
    synopsis: text.length >= 80 && isPortuguese(text) ? { text: shorten(text, 3000), source: "Open Library", url: `https://openlibrary.org${doc.key}` } : null,
  };
}

/** O que os catálogos gratuitos sabem do livro. O que não for encontrado volta vazio, nunca inventado. */
export async function bookInfo(book: Book): Promise<BookInfo & { complete: boolean }> {
  const found = await Promise.allSettled([fromGoogleBooks(book), fromOpenLibraryWork(book), book.isbn ? exactEdition(book.isbn, KEEP) : null]);
  for (const f of found) if (f.status === "rejected") console.warn("Sobre o livro:", f.reason instanceof Error ? f.reason.message : f.reason);
  const exact = found[2].status === "fulfilled" ? found[2].value : null;
  const known = plain(exact?.synopsis ?? "");
  if (found[0].status === "rejected" && found[1].status === "rejected" && !exact?.pages) throw new Error("Nenhum catálogo respondeu.");
  const google = found[0].status === "fulfilled" ? found[0].value : null;
  const open = found[1].status === "fulfilled" ? found[1].value : null;
  return {
    pages: google?.pages?.exact ? google.pages : exact?.pages ? { count: exact.pages, exact: true } : (google?.pages ?? open?.pages ?? null),
    edition: google?.edition ?? exact?.edition ?? null,
    synopsis:
      google?.synopsis ?? (known.length >= 80 && isPortuguese(known) ? { text: shorten(known, 3000), source: "BrasilAPI", url: null } : (open?.synopsis ?? null)),
    complete: found.every((f) => f.status === "fulfilled"),
  };
}
