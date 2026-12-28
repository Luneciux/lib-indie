/** Sites de onde as capas podem vir. */
const COVER_HOSTS = new Set(["covers.openlibrary.org", "books.google.com", "brasilapi.com.br"]);

export function cleanCoverUrl(value: string | null | undefined): string | null {
  if (!value || value.length > 500 || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && COVER_HOSTS.has(url.hostname) ? value : null;
}

/** "default=false" faz o site responder erro, e não uma imagem vazia, quando a capa não existe. */
export const openLibraryCover = (id: number) => `https://covers.openlibrary.org/b/id/${id}-L.jpg?default=false`;

/** Foto tirada pelo dono. O id é sorteado, então só chega nela quem vê o livro. */
export const photoCover = (id: string) => `/capa/${id}`;
export const isPhotoCover = (url: string) => /^\/capa\/[0-9a-f-]{36}$/.test(url);

/** Guarda de onde tirar a capa. Quem abre o endereço e acha a imagem é /capa/<isbn>. */
export const brasilCover = (isbn: string) => `https://brasilapi.com.br/api/isbn/v1/${isbn}`;

/**
 * Endereço que a tela usa. As capas do Open Library passam por /capa/<id>, que guarda
 * a imagem no cache da Vercel: o site de origem é lento e responde com redirecionamentos.
 */
export const coverSrc = (url: string) =>
  url.replace(/^https:\/\/(?:covers\.openlibrary\.org\/b\/id\/(\d+)-.*|brasilapi\.com\.br\/api\/isbn\/v1\/(\d{13}))$/, "/capa/$1$2");
