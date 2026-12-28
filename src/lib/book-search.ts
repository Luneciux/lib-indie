import { cleanCoverUrl, openLibraryCover } from "./covers";
import { classify } from "./genres";
import { sameAuthor, titleKey } from "./title";

export type FoundBook = {
  title: string;
  author: string;
  isbn: string | null;
  coverUrl: string | null;
};

type Edition = { title?: string; cover_i?: number };
type OpenLibraryDoc = {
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

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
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
    fields: "key,title,author_name,cover_i,subject,editions,editions.title,editions.cover_i",
    lang: "pt",
    limit: String(limit),
  });
  return (await getJson<{ docs?: OpenLibraryDoc[] }>(`https://openlibrary.org/search.json?${params}`)).docs ?? [];
}

const openLibrary = async (query: string, limit: number) =>
  fromOpenLibrary(await openLibraryDocs(query, limit), asIsbn(query));

async function googleBooks(query: string, limit: number) {
  const isbn = asIsbn(query);
  const params = new URLSearchParams({ q: isbn ? `isbn:${isbn}` : query, maxResults: String(limit) });
  if (process.env.GOOGLE_BOOKS_API_KEY) params.set("key", process.env.GOOGLE_BOOKS_API_KEY);
  const data = await getJson<{ items?: GoogleVolume[] }>(`https://www.googleapis.com/books/v1/volumes?${params}`);
  return fromGoogle(data.items ?? []);
}

/** Tenta os dois catálogos em ordem. Só falha se nenhum dos dois responder. */
export async function searchBooks(query: string, limit = 8): Promise<FoundBook[]> {
  const sources = process.env.GOOGLE_BOOKS_API_KEY ? [googleBooks, openLibrary] : [openLibrary, googleBooks];
  let answered = false;
  for (const source of sources) {
    try {
      const found = await source(query, limit);
      if (found.length) return found;
      answered = true;
    } catch (error) {
      console.warn("Busca de livros:", error instanceof Error ? error.message : error);
    }
  }
  if (!answered) throw new Error("Nenhum catálogo de livros respondeu.");
  return [];
}

type Wanted = { title: string; author: string };

/** Mesmo livro: títulos iguais, ou um começando pelo outro (subtítulo), e autor compatível. */
export function sameBook(a: Wanted, b: Wanted): boolean {
  const [x, y] = [titleKey(a.title), titleKey(b.title)].sort((m, n) => m.length - n.length) as [string, string];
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

const queryFor = (book: Wanted) => `${book.title} ${book.author}`.trim();

/** Capa, gênero e temas de um livro já guardado. Só falha se nenhum catálogo responder. */
export async function lookUp(book: Wanted): Promise<{ coverUrl: string | null; genre: string; themes: string[] }> {
  const docs = await openLibraryDocs(queryFor(book), 5).catch(() => null);
  const matches = (docs ?? []).flatMap((doc) =>
    fromOpenLibrary([doc], null)
      .filter((f) => sameBook(book, f))
      .map((f) => ({ ...f, subjects: doc.subject ?? [] })),
  );
  let coverUrl = matches.find((m) => m.coverUrl)?.coverUrl ?? null;
  if (!coverUrl) {
    const google = await googleBooks(queryFor(book), 5).catch(() => null);
    if (!docs && !google) throw new Error("Nenhum catálogo de livros respondeu.");
    coverUrl = google?.find((f) => f.coverUrl && sameBook(book, f))?.coverUrl ?? null;
  }
  return { coverUrl, ...classify(matches.flatMap((m) => m.subjects)) };
}

type EditionRecord = { covers?: number[]; languages?: { key: string }[] };

/** Capas de várias edições do livro, com as em português primeiro. */
export async function coverOptions(book: Wanted, limit = 18): Promise<string[]> {
  const docs = await openLibraryDocs(queryFor(book), 5);
  const works = docs.filter((d) => fromOpenLibrary([d], null).some((f) => sameBook(book, f))).slice(0, 2);
  const main = works.flatMap((d) => [d.editions?.docs?.[0]?.cover_i, d.cover_i]);
  const editions = await Promise.all(
    works.map((d) =>
      getJson<{ entries?: EditionRecord[] }>(`https://openlibrary.org${d.key}/editions.json?limit=100`)
        .then((r) => r.entries ?? [])
        .catch(() => []),
    ),
  );
  const rank = (e: EditionRecord) => (e.languages?.some((l) => l.key.endsWith("/por")) ? 0 : 1);
  const rest = editions.flat().sort((a, b) => rank(a) - rank(b)).map((e) => e.covers?.[0]);
  const ids = new Set([...main, ...rest].filter((id): id is number => typeof id === "number" && id > 0));
  return [...ids].slice(0, limit).map(openLibraryCover);
}
