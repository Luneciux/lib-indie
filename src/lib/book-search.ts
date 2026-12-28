import type { NewBook } from "./library";

export type FoundBook = Required<Pick<NewBook, "title" | "author">> & {
  isbn: string | null;
  coverUrl: string | null;
};

type OpenLibraryDoc = { title?: string; author_name?: string[]; cover_i?: number; isbn?: string[] };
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

export function fromOpenLibrary(docs: OpenLibraryDoc[], isbn: string | null): FoundBook[] {
  return docs
    .filter((d) => d.title)
    .map((d) => ({
      title: d.title!,
      author: d.author_name?.slice(0, 3).join(", ") ?? "",
      isbn,
      coverUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
    }));
}

export function fromGoogle(items: GoogleVolume[]): FoundBook[] {
  return items
    .map((i) => i.volumeInfo ?? {})
    .filter((v) => v.title)
    .map((v) => ({
      title: v.title!,
      author: v.authors?.slice(0, 3).join(", ") ?? "",
      isbn: v.industryIdentifiers?.find((x) => x.type === "ISBN_13")?.identifier ?? null,
      coverUrl: v.imageLinks?.thumbnail?.replace(/^http:/, "https:") ?? null,
    }));
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`${new URL(url).host} respondeu ${response.status}`);
  return response.json() as Promise<T>;
}

async function openLibrary(query: string, limit: number) {
  const isbn = asIsbn(query);
  const params = new URLSearchParams({
    ...(isbn ? { isbn } : { q: query }),
    fields: "title,author_name,cover_i",
    limit: String(limit),
  });
  const data = await getJson<{ docs?: OpenLibraryDoc[] }>(`https://openlibrary.org/search.json?${params}`);
  return fromOpenLibrary(data.docs ?? [], isbn);
}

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
