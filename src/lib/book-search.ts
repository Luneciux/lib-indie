import { brasilCover, cleanCoverUrl, openLibraryCover } from "./covers";
import { classify } from "./genres";
import { sameAuthor, titleKey } from "./title";

export type FoundBook = {
  title: string;
  author: string;
  isbn: string | null;
  coverUrl: string | null;
};

type Edition = { title?: string; cover_i?: number; isbn?: string[]; language?: string[] };
export type OpenLibraryDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  editions?: { docs?: Edition[] };
  subject?: string[];
};
export type GoogleVolume = {
  saleInfo?: { isEbook?: boolean };
  volumeInfo?: {
    title?: string;
    language?: string;
    authors?: string[];
    description?: string;
    pageCount?: number;
    publisher?: string;
    publishedDate?: string;
    industryIdentifiers?: { type: string; identifier: string }[];
    imageLinks?: { thumbnail?: string };
  };
};

/** Retorna o ISBN limpo se o texto for um ISBN-10 ou ISBN-13. */
export function asIsbn(query: string): string | null {
  const digits = query.replace(/[\s-]/g, "").toUpperCase();
  return /^(\d{13}|\d{9}[\dX])$/.test(digits) ? digits : null;
}

/** Prefere o título e a capa da edição em português; a obra fica de reserva. */
export function fromOpenLibrary(docs: OpenLibraryDoc[], isbn: string | null): FoundBook[] {
  return docs.flatMap((d) => {
    const edition = d.editions?.docs?.[0];
    // Só acento ou espaço diferente: a grafia da obra costuma ser a mais limpa.
    const sameTitle = titleKey(edition?.title ?? "") === titleKey(d.title ?? "");
    const title = (sameTitle ? d.title : edition?.title) || d.title;
    const cover = edition?.cover_i || d.cover_i;
    if (!title) return [];
    return [{ title, author: d.author_name?.[0] ?? "", isbn, coverUrl: cover ? openLibraryCover(cover) : null }];
  });
}

export function fromGoogle(items: GoogleVolume[]): FoundBook[] {
  return items
    .map((i) => i.volumeInfo ?? {})
    .filter((v) => v.title)
    .map((v) => ({
      title: v.title!,
      author: v.authors?.slice(0, 3).join(", ") ?? "",
      isbn: v.industryIdentifiers?.find((x) => x.type === "ISBN_13")?.identifier ?? null,
      coverUrl: cleanCoverUrl(v.imageLinks?.thumbnail?.replace(/^http:/, "https:")),
    }));
}

export async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(6000),
    headers: { "user-agent": "estante-app/1.0" },
  });
  if (!response.ok) throw new Error(`${new URL(url).host} respondeu ${response.status}`);
  return response.json() as Promise<T>;
}

async function openLibraryDocs(query: string, limit: number) {
  const isbn = asIsbn(query);
  const params = new URLSearchParams({
    ...(isbn ? { isbn } : { q: query }),
    fields: "key,title,author_name,cover_i,subject,editions,editions.title,editions.cover_i,editions.isbn,editions.language",
    lang: "pt",
    limit: String(limit),
  });
  return (await getJson<{ docs?: OpenLibraryDoc[] }>(`https://openlibrary.org/search.json?${params}`)).docs ?? [];
}

/** Busca com os filtros do Open Library, dos mais procurados aos menos. A resposta vale por um dia para todo mundo. */
export async function olSearch(query: string, limit: number) {
  const params = new URLSearchParams({
    q: query,
    fields: "key,title,author_name,cover_i,subject,editions,editions.title,editions.cover_i,editions.language",
    lang: "pt",
    sort: "readinglog",
    limit: String(limit),
  });
  const url = `https://openlibrary.org/search.json?${params}`;
  return (await getJson<{ docs?: OpenLibraryDoc[] }>(url, { next: { revalidate: 86_400 } })).docs ?? [];
}

const openLibrary = async (query: string, limit: number) =>
  fromOpenLibrary(await openLibraryDocs(query, limit), asIsbn(query));

/** Só vale o que tem cara de chave do Google, para um texto provisório na variável não derrubar a busca. */
const googleKey = () => (process.env.GOOGLE_BOOKS_API_KEY ?? "").trim().match(/^(AIza|AQ\.)\S+$/)?.[0] ?? "";

export async function googleVolumes(query: string, limit: number, init?: RequestInit) {
  const isbn = asIsbn(query);
  const params = new URLSearchParams({ q: isbn ? `isbn:${isbn}` : query, maxResults: String(limit), country: "BR" });
  if (googleKey()) params.set("key", googleKey());
  const data = await getJson<{ items?: GoogleVolume[] }>(`https://www.googleapis.com/books/v1/volumes?${params}`, init);
  return data.items ?? [];
}

const googleBooks = async (query: string, limit: number) => fromGoogle(await googleVolumes(query, limit));

/** O último número de um ISBN-13 confere os outros doze. */
const check13 = (twelve: string) => String((10 - ([...twelve].reduce((total, d, i) => total + Number(d) * (i % 2 ? 3 : 1), 0) % 10)) % 10);

/** Um número digitado errado quase nunca passa, e não vira outro livro. */
export function isRealIsbn(isbn: string) {
  if (isbn.length === 13) return /^97[89]/.test(isbn) && check13(isbn.slice(0, 12)) === isbn[12];
  return [...isbn].reduce((total, d, i) => total + (d === "X" ? 10 : Number(d)) * (10 - i), 0) % 11 === 0;
}

/** ISBN-10 vira ISBN-13, que é o formato de todos os catálogos. */
export function isbn13(isbn: string): string {
  if (isbn.length === 13) return isbn;
  const digits = `978${isbn.slice(0, 9)}`;
  return `${digits}${check13(digits)}`;
}

type BrasilBook = { title?: string | null; subtitle?: string | null; authors?: string[] | null; cover_url?: string | null; page_count?: number | null; synopsis?: string | null; publisher?: string | null; year?: number | null };

/** A CBL guarda "SOBRENOME, NOME" e títulos em maiúsculas. */
const calm = (text: string) =>
  text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase()) : text;
const authorName = (name: string) => calm(name.trim()).split(/,\s*/).reverse().join(" ");

const brasilRecord = (isbn: string, init?: RequestInit) => getJson<BrasilBook>(brasilCover(isbn13(isbn)), init);

/** A edição exata, pelo ISBN, nos catálogos que têm ficha dela. A brasileira na frente. */
export async function exactEdition(isbn: string, init?: RequestInit) {
  const [brasil, open] = await Promise.all([
    brasilRecord(isbn, init).catch(() => null),
    getJson<{ number_of_pages?: number }>(`https://openlibrary.org/isbn/${isbn}.json`, init).catch(() => null),
  ]);
  return {
    pages: [brasil?.page_count, open?.number_of_pages].find((n) => typeof n === "number" && n >= 10) ?? null,
    synopsis: brasil?.synopsis ?? "",
    edition: brasil?.publisher ? [calm(brasil.publisher), brasil.year].filter(Boolean).join(", ") : null,
  };
}

/** Catálogo brasileiro (CBL e Mercado Editorial), só por ISBN. */
async function brasilApi(query: string): Promise<FoundBook[]> {
  const isbn = asIsbn(query);
  if (!isbn) return [];
  const found = await brasilRecord(isbn);
  if (!found.title) return [];
  return [
    {
      title: calm(found.title),
      author: found.authors?.slice(0, 3).map(authorName).join(", ") ?? "",
      isbn: isbn13(isbn),
      coverUrl: imageOf(found) ? brasilCover(isbn13(isbn)) : null,
    },
  ];
}

/** Só imagem pública por https, em um site com nome. */
function imageOf({ cover_url: url }: BrasilBook): string | null {
  const secure = url?.replace(/^http:/, "https:");
  if (!secure || !URL.canParse(secure)) return null;
  const { protocol, hostname, port } = new URL(secure);
  return protocol === "https:" && !port && /\.[a-z]{2,}$/i.test(hostname) ? secure : null;
}

export const coverOfIsbn = async (isbn: string) => imageOf(await brasilRecord(isbn));

/** Capas da edição exata, pelo número da contracapa. */
export async function coversByIsbn(isbn: string): Promise<string[]> {
  const found = await Promise.allSettled([openLibrary(isbn, 3), brasilApi(isbn), googleBooks(isbn, 3)]);
  // Google fora do ar ou com a chave recusada não pode passar por "livro sem capa" sem ninguém saber.
  const google = found[2]!;
  if (google.status === "rejected") console.warn("Google Livros:", google.reason instanceof Error ? google.reason.message : google.reason);
  // A BrasilAPI responde erro quando não conhece o ISBN: só é falha se nenhum catálogo respondeu.
  if (found.every((f) => f.status === "rejected")) throw new Error("Nenhum catálogo de livros respondeu.");
  const covers = found.flatMap((f) => (f.status === "fulfilled" ? f.value : [])).map((b) => b.coverUrl);
  return [...new Set(covers.filter((c) => c !== null))];
}

/** O registro do Google de uma capa que veio de lá. */
export async function googleVolume(id: string) {
  const key = googleKey();
  return getJson<GoogleVolume>(`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(id)}?country=BR${key && `&key=${key}`}`);
}

/** Um catálogo conhece o livro sem ter a imagem: a capa pode estar em outro. */
async function withCover([book, ...rest]: FoundBook[], isbn: string): Promise<FoundBook[]> {
  const [exact] = await coversByIsbn(isbn).catch(() => []);
  const [coverUrl = null] = exact ? [exact] : (await googleCovers(book!).catch(() => [])).map((c) => c.url);
  return [{ ...book!, coverUrl }, ...rest];
}

/** Tenta os catálogos em ordem. Só falha se nenhum responder. */
export async function searchBooks(query: string, limit = 8): Promise<FoundBook[]> {
  const sources = googleKey() ? [googleBooks, openLibrary] : [openLibrary, googleBooks];
  const isbn = asIsbn(query);
  if (isbn) sources.splice(1, 0, brasilApi);
  let answered = false;
  for (const source of sources) {
    try {
      const found = await source(query, limit);
      if (found.length) return isbn && !found[0]!.coverUrl ? withCover(found, isbn) : found;
      answered = true;
    } catch (error) {
      console.warn("Busca de livros:", error instanceof Error ? error.message : error);
    }
  }
  if (!answered) throw new Error("Nenhum catálogo de livros respondeu.");
  return [];
}

type Wanted = { title: string; author: string };

/** "O Auto da Compadecida" está no catálogo como "Auto da Compadecida". */
const bare = (title: string) => title.replace(/^\s*(os?|as?|uma?|the)\s+/i, "");

/** Mesmo livro: títulos iguais, ou um começando pelo outro (subtítulo), e autor compatível. */
export function sameBook(a: Wanted, b: Wanted): boolean {
  const [x, y] = [titleKey(bare(a.title)), titleKey(bare(b.title))].sort((m, n) => m.length - n.length) as [string, string];
  if (!x || !(x === y || (x.length >= 5 && y.startsWith(x)))) return false;
  return sameAuthor(a.author, b.author);
}

type Rated = OpenLibraryDoc & { ratings_average?: number; ratings_count?: number };

/** Nota média (de 0 a 10) que leitores do mundo todo deram no Open Library. Poucas notas não dizem nada. */
export async function publicRating(book: Wanted): Promise<{ score: number; count: number } | null> {
  const params = new URLSearchParams({
    q: queryFor(book),
    fields: "key,title,author_name,editions,editions.title,ratings_average,ratings_count",
    lang: "pt",
    limit: "5",
  });
  const { docs = [] } = await getJson<{ docs?: Rated[] }>(`https://openlibrary.org/search.json?${params}`);
  const [best] = docs
    .filter((d) => (d.ratings_count ?? 0) >= 5 && fromOpenLibrary([d], null).some((f) => sameBook(book, f)))
    .sort((a, b) => b.ratings_count! - a.ratings_count!);
  return best ? { score: Math.round(best.ratings_average! * 20) / 10, count: best.ratings_count! } : null;
}

/** Uma capa e se ela é de uma edição em português. */
type Found = { url: string; pt: boolean };
/** Os livros daqui são quase todos em português: capa em outra língua só quando não há outra. */
const ptFirst = (covers: Found[]) => [...covers].sort((a, b) => Number(b.pt) - Number(a.pt));

/** O Google costuma conhecer a edição pelo ISBN sem ter a imagem, e ter a capa em outro registro do mesmo título. */
async function googleMatches(book: Wanted): Promise<{ covers: Found[]; isbns: string[] }> {
  const isbns = new Set<string>();
  const title = book.title.replace(/\s*(\([^)]*\)|[-–:]\s*edição\b.*)\s*$/iu, "") || book.title;
  // O catálogo às vezes põe o tradutor ou a editora na frente do autor.
  for (const name of book.author.split(",").slice(0, 2)) {
    const wanted = { title, author: name.trim() };
    const covers = (await googleVolumes(queryFor(wanted), 10)).flatMap((volume) =>
      fromGoogle([volume])
        .filter((f) => sameBook(wanted, f))
        .flatMap((f) => {
          const pt = volume.volumeInfo?.language?.startsWith("pt") ?? false;
          if (f.coverUrl) return [{ url: f.coverUrl, pt }];
          if (f.isbn && pt) isbns.add(f.isbn);
          return [];
        }),
    );
    if (covers.length) return { covers: ptFirst(covers), isbns: [...isbns] };
  }
  return { covers: [], isbns: [...isbns] };
}

const googleCovers = async (book: Wanted) => (await googleMatches(book)).covers;

/** Edições brasileiras que o Google conhece sem ter a imagem: outro catálogo pode ter. */
async function coversElsewhere(isbns: string[]): Promise<string[]> {
  const found = await Promise.allSettled(isbns.slice(0, 3).flatMap((isbn) => [openLibrary(isbn, 1), brasilApi(isbn)]));
  const covers = found.flatMap((f) => (f.status === "fulfilled" ? f.value : [])).map((b) => b.coverUrl);
  return [...new Set(covers.filter((c) => c !== null))];
}

/** Pontuação e artigo do começo atrapalham a busca do Open Library. */
export const queryFor = (book: Wanted) => `${bare(book.title)} ${book.author}`.replace(/[^\p{L}\p{N}\p{M}'’]+/gu, " ").trim();

/** Os resultados que são o livro procurado. */
function worksOf(book: Wanted, docs: OpenLibraryDoc[]): OpenLibraryDoc[] {
  const works = docs.filter((d) => fromOpenLibrary([d], null).some((f) => sameBook(book, f)));
  // Um resultado só, do mesmo autor, com o título em outra língua: é a obra original da tradução.
  const [only] = docs;
  const author = only?.author_name?.[0];
  if (!works.length && docs.length === 1 && book.author && author && sameAuthor(book.author, author))
    return [only!];
  return works;
}

/**
 * Capa, gênero e temas de um livro já guardado. Só falha se nenhum catálogo responder.
 * A capa vem da edição exata, depois de qualquer edição em português e, por último, de outra língua.
 */
export async function lookUp(book: Wanted & { isbn?: string | null }): Promise<{ coverUrl: string | null; genre: string; themes: string[] }> {
  const docs = await openLibraryDocs(queryFor(book), 5).catch(() => null);
  const works = worksOf(book, docs ?? []);
  const info = classify(works.flatMap((w) => w.subject ?? []));

  const known = book.isbn && asIsbn(book.isbn);
  const [exact] = known ? await coversByIsbn(known).catch(() => []) : [];
  if (exact) return { coverUrl: exact, ...info };

  const first = works.flatMap((w) => w.editions?.docs?.slice(0, 1) ?? []);
  const main = first.find((e) => e.cover_i && e.language?.includes("por"))?.cover_i;
  if (main) return { coverUrl: openLibraryCover(main), ...info };

  const matches = await googleMatches(book).catch(() => null);
  if (!docs && !matches) throw new Error("Nenhum catálogo de livros respondeu.");
  const google = matches?.covers;
  if (google?.[0]?.pt) return { coverUrl: google[0].url, ...info };

  const editions = await editionCovers(works);
  if (editions[0]?.pt) return { coverUrl: editions[0].url, ...info };

  // O Open Library às vezes conhece a edição brasileira sem ter a imagem dela.
  const isbn = first.flatMap((e) => e.isbn ?? []).find((n) => /^(97[89])?(85|65)/.test(n));
  if (isbn && (await coverOfIsbn(isbn).catch(() => null))) return { coverUrl: brasilCover(isbn13(isbn)), ...info };

  const [elsewhere] = await coversElsewhere(matches?.isbns ?? []);
  if (elsewhere) return { coverUrl: elsewhere, ...info };

  const foreign = first.find((e) => e.cover_i)?.cover_i ?? works.find((w) => w.cover_i)?.cover_i;
  return { coverUrl: google?.[0]?.url ?? (foreign ? openLibraryCover(foreign) : (editions[0]?.url ?? null)), ...info };
}

type EditionRecord = { covers?: number[]; languages?: { key: string }[]; isbn_13?: string[]; isbn_10?: string[] };

/** Capas das edições destas obras, com as em português primeiro. */
async function editionCovers(works: OpenLibraryDoc[]): Promise<Found[]> {
  const editions = await Promise.all(
    works.map((d) =>
      getJson<{ entries?: EditionRecord[] }>(`https://openlibrary.org${d.key}/editions.json?limit=100`)
        .then((r) => r.entries ?? [])
        .catch(() => []),
    ),
  );
  const covers = editions.flat().flatMap((e) => {
    const id = e.covers?.[0];
    return typeof id === "number" && id > 0 ? [{ url: openLibraryCover(id), pt: e.languages?.some((l) => l.key.endsWith("/por")) ?? false }] : [];
  });
  return ptFirst(covers);
}

const isbnOf = (e: EditionRecord) => {
  const isbn = [...(e.isbn_13 ?? []), ...(e.isbn_10 ?? [])].map(asIsbn).find((n) => n && isRealIsbn(n));
  return isbn ? isbn13(isbn) : null;
};
/** O catálogo não ter o registro é resposta. Só falha se ele não responder. */
const orNone = (error: unknown) => {
  if (error instanceof Error && / 404$/.test(error.message)) return null;
  throw error;
};

/** O ISBN da edição de onde veio uma capa do Open Library. */
export async function isbnOfLibraryCover(id: string): Promise<string | null> {
  const cover = await getJson<{ olid?: string | null }>(`https://covers.openlibrary.org/b/id/${id}.json`).catch(orNone);
  if (!cover?.olid || !/^OL\d+M$/.test(cover.olid)) return null;
  const edition = await getJson<EditionRecord>(`https://openlibrary.org/books/${cover.olid}.json`).catch(orNone);
  return edition && isbnOf(edition);
}

const isbnOfVolume = (v: GoogleVolume | null) => {
  const isbn = v ? fromGoogle([v])[0]?.isbn : null;
  return isbn && isRealIsbn(isbn) ? isbn : null;
};
/** O ISBN do registro de onde veio uma capa do Google. */
export const isbnOfGoogleCover = async (id: string) => isbnOfVolume(await googleVolume(id).catch(orNone));

export type EditionCover = { isbn: string; image: string; coverUrl: string; ebook: boolean };

/** Edições deste livro que têm imagem e ISBN, para comparar com a capa da pessoa. */
export async function editionsWithCover(book: Wanted): Promise<{ editions: EditionCover[]; complete: boolean }> {
  const author = book.author.split(",")[0]!.trim();
  const found = await Promise.allSettled([
    googleVolumes(queryFor({ title: book.title, author }), 20).then((volumes) =>
      volumes.flatMap((v) => {
        const [f] = fromGoogle([v]);
        const isbn = isbnOfVolume(v);
        return f?.coverUrl && isbn && sameBook(book, f) ? [{ isbn, image: f.coverUrl, coverUrl: f.coverUrl, ebook: v.saleInfo?.isEbook ?? false }] : [];
      }),
    ),
    openLibraryDocs(queryFor(book), 5).then(async (docs) => {
      const works = worksOf(book, docs).filter((d) => d.key).slice(0, 2);
      const lists = await Promise.all(works.map((d) => getJson<{ entries?: EditionRecord[] }>(`https://openlibrary.org${d.key}/editions.json?limit=200`)));
      const brazil = (e: { isbn: string; pt: boolean }) => Number(e.pt) + Number(/^978(85|65)/.test(e.isbn));
      return lists
        .flatMap((l) => l.entries ?? [])
        .flatMap((e) => {
          const id = e.covers?.[0];
          const isbn = isbnOf(e);
          return isbn && typeof id === "number" && id > 0
            ? [{ isbn, image: `https://covers.openlibrary.org/b/id/${id}-M.jpg?default=false`, coverUrl: openLibraryCover(id), ebook: false, pt: e.languages?.some((l) => l.key.endsWith("/por")) ?? false }]
            : [];
        })
        // Livros muito traduzidos têm centenas de edições: só as daqui.
        .filter((e) => brazil(e) > 0)
        .sort((a, b) => brazil(b) - brazil(a))
        .slice(0, 20)
        .map(({ pt: _, ...e }) => e);
    }),
  ]);
  return { editions: found.flatMap((f) => (f.status === "fulfilled" ? f.value : [])), complete: found.every((f) => f.status === "fulfilled") };
}

/** Capas para o dono escolher. */
export async function coverOptions(book: Wanted, limit = 18): Promise<string[]> {
  const [docs, google] = await Promise.all([
    openLibraryDocs(queryFor(book), 5).catch(() => null),
    googleMatches(book).catch(() => null),
  ]);
  if (!docs && !google) throw new Error("Nenhum catálogo de livros respondeu.");
  const top = worksOf(book, docs ?? []).slice(0, 2);
  const main = top.flatMap((d) => [
    ...(d.editions?.docs ?? []).slice(0, 1).map((e) => ({ id: e.cover_i, pt: e.language?.includes("por") ?? false })),
    { id: d.cover_i, pt: false },
  ]);
  const elsewhere = (await coversElsewhere(google?.isbns ?? [])).map((url) => ({ url, pt: true }));
  const library = [...main.flatMap(({ id, pt }) => (id ? [{ url: openLibraryCover(id), pt }] : [])), ...(await editionCovers(top))];
  // A mesma capa pode vir da obra e de uma edição em português: vale a que diz a língua.
  const urls = ptFirst([...(google?.covers ?? []), ...elsewhere, ...library]).map((c) => c.url);
  return [...new Set(urls)].slice(0, limit);
}
