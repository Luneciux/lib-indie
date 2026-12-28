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
type GoogleVolume = {
  volumeInfo?: {
    title?: string;
    authors?: string[];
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

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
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
    fields: "key,title,author_name,cover_i,subject,editions,editions.title,editions.cover_i,editions.isbn",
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

async function googleBooks(query: string, limit: number) {
  const isbn = asIsbn(query);
  const params = new URLSearchParams({ q: isbn ? `isbn:${isbn}` : query, maxResults: String(limit), country: "BR" });
  if (googleKey()) params.set("key", googleKey());
  const data = await getJson<{ items?: GoogleVolume[] }>(`https://www.googleapis.com/books/v1/volumes?${params}`);
  return fromGoogle(data.items ?? []);
}

/** ISBN-10 vira ISBN-13, que é o formato de todos os catálogos. */
export function isbn13(isbn: string): string {
  if (isbn.length === 13) return isbn;
  const digits = `978${isbn.slice(0, 9)}`;
  const sum = [...digits].reduce((total, d, i) => total + Number(d) * (i % 2 ? 3 : 1), 0);
  return `${digits}${(10 - (sum % 10)) % 10}`;
}

type BrasilBook = { title?: string | null; subtitle?: string | null; authors?: string[] | null; cover_url?: string | null };

/** A CBL guarda "SOBRENOME, NOME" e títulos em maiúsculas. */
const calm = (text: string) =>
  text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase()) : text;
const authorName = (name: string) => calm(name.trim()).split(/,\s*/).reverse().join(" ");

const brasilRecord = (isbn: string) => getJson<BrasilBook>(brasilCover(isbn13(isbn)));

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

/** Um catálogo conhece o livro sem ter a imagem: a capa pode estar em outro. */
async function withCover([book, ...rest]: FoundBook[], isbn: string): Promise<FoundBook[]> {
  const [exact] = await coversByIsbn(isbn).catch(() => []);
  const [coverUrl = null] = exact ? [exact] : await googleCovers(book!).catch(() => []);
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

/** O Google costuma conhecer a edição pelo ISBN sem ter a imagem, e ter a capa em outro registro do mesmo título. */
async function googleCovers(book: Wanted): Promise<string[]> {
  const title = book.title.replace(/\s*(\([^)]*\)|[-–:]\s*edição\b.*)\s*$/iu, "") || book.title;
  // O catálogo às vezes põe o tradutor ou a editora na frente do autor.
  for (const name of book.author.split(",").slice(0, 2)) {
    const wanted = { title, author: name.trim() };
    const covers = (await googleBooks(queryFor(wanted), 10)).filter((f) => sameBook(wanted, f)).flatMap((f) => f.coverUrl ?? []);
    if (covers.length) return covers;
  }
  return [];
}

/** Pontuação e artigo do começo atrapalham a busca do Open Library. */
const queryFor = (book: Wanted) => `${bare(book.title)} ${book.author}`.replace(/[^\p{L}\p{N}\p{M}'’]+/gu, " ").trim();

/** Os resultados que são o livro procurado. */
function worksOf(book: Wanted, docs: OpenLibraryDoc[]): { works: OpenLibraryDoc[]; translated: boolean } {
  const works = docs.filter((d) => fromOpenLibrary([d], null).some((f) => sameBook(book, f)));
  // Um resultado só, do mesmo autor, com o título em outra língua: é a obra original da tradução.
  const [only] = docs;
  const author = only?.author_name?.[0];
  if (!works.length && docs.length === 1 && book.author && author && sameAuthor(book.author, author))
    return { works: [only!], translated: true };
  return { works, translated: false };
}

/** Capa, gênero e temas de um livro já guardado. Só falha se nenhum catálogo responder. */
export async function lookUp(book: Wanted & { isbn?: string | null }): Promise<{ coverUrl: string | null; genre: string; themes: string[] }> {
  const docs = await openLibraryDocs(queryFor(book), 5).catch(() => null);
  const { works, translated } = worksOf(book, docs ?? []);
  const matches = works.flatMap((doc) =>
    fromOpenLibrary([doc], null)
      .map((f) => ({ ...f, subjects: doc.subject ?? [], isbns: doc.editions?.docs?.[0]?.isbn ?? [] })),
  );
  let coverUrl = matches.find((m) => m.coverUrl)?.coverUrl ?? null;
  if (translated) coverUrl = (await googleCovers(book).catch(() => []))[0] ?? (await editionCovers(works))[0] ?? coverUrl;
  if (!coverUrl) {
    const known = book.isbn && asIsbn(book.isbn);
    if (known) coverUrl = (await coversByIsbn(known).catch(() => []))[0] ?? null;
  }
  if (!coverUrl) {
    // O Open Library às vezes conhece a edição brasileira sem ter a imagem dela.
    const isbn = matches.flatMap((m) => m.isbns).find((n) => /^(97[89])?(85|65)/.test(n));
    if (isbn && (await coverOfIsbn(isbn).catch(() => null))) coverUrl = brasilCover(isbn13(isbn));
  }
  if (!coverUrl) {
    const google = await googleCovers(book).catch(() => null);
    if (!docs && !google) throw new Error("Nenhum catálogo de livros respondeu.");
    coverUrl = google?.[0] ?? null;
  }
  return { coverUrl, ...classify(matches.flatMap((m) => m.subjects)) };
}

type EditionRecord = { covers?: number[]; languages?: { key: string }[] };

/** Capas das edições destas obras, com as em português primeiro. */
async function editionCovers(works: OpenLibraryDoc[]): Promise<string[]> {
  const editions = await Promise.all(
    works.map((d) =>
      getJson<{ entries?: EditionRecord[] }>(`https://openlibrary.org${d.key}/editions.json?limit=100`)
        .then((r) => r.entries ?? [])
        .catch(() => []),
    ),
  );
  const rank = (e: EditionRecord) => (e.languages?.some((l) => l.key.endsWith("/por")) ? 0 : 1);
  const rest = editions.flat().sort((a, b) => rank(a) - rank(b)).map((e) => e.covers?.[0]);
  return rest.filter((id): id is number => typeof id === "number" && id > 0).map(openLibraryCover);
}

/** Capas para o dono escolher. */
export async function coverOptions(book: Wanted, limit = 18): Promise<string[]> {
  const [docs, google] = await Promise.all([
    openLibraryDocs(queryFor(book), 5).catch(() => null),
    googleCovers(book).catch(() => null),
  ]);
  if (!docs && !google) throw new Error("Nenhum catálogo de livros respondeu.");
  const { works, translated } = worksOf(book, docs ?? []);
  const top = works.slice(0, 2);
  const main = top.flatMap((d) => [d.editions?.docs?.[0]?.cover_i, d.cover_i]).flatMap((id) => (id ? openLibraryCover(id) : []));
  const rest = await editionCovers(top);
  const library = translated ? [...rest, ...main] : [...main, ...rest];
  // Da tradução, o Google tem a capa em português, e o Open Library a do original.
  const covers = translated ? [...(google ?? []), ...library] : [...library.slice(0, limit - (google?.length ?? 0)), ...(google ?? [])];
  return [...new Set(covers)].slice(0, limit);
}
