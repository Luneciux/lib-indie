import { sameWriter } from "./shelf-groups";
import { titleKey } from "./title";

type Book = { title: string; author: string };
export type Passage = { text: string; source: string; url: string | null };
export type Writer = Passage & { name: string; image: string | null };

/** Corta no fim de um parágrafo, ou de uma frase se o parágrafo for enorme. */
export function shorten(text: string, most: number) {
  if (text.length <= most) return text;
  const head = text.slice(0, most);
  const paragraph = head.lastIndexOf("\n");
  if (paragraph > most / 2) return head.slice(0, paragraph).trim();
  const sentence = Math.max(head.lastIndexOf(". "), head.lastIndexOf(".\n"));
  return sentence > 0 ? head.slice(0, sentence + 1) : `${head.slice(0, head.lastIndexOf(" "))}…`;
}

/** O primeiro autor, na ordem em que se fala: "Assis, Machado de" vira "Machado de Assis". */
export function firstAuthor(author: string) {
  const [before = "", after = ""] = author.split(/\s+(?:e|and)\s+|[;&/]/i)[0]!.split(",").map((s) => s.trim());
  return after && !/\s/.test(before) ? `${after} ${before}` : before;
}

export type Article = { title: string; extract?: string; fullurl?: string; index?: number; pageprops?: Record<string, string>; thumbnail?: { source: string } };

/**
 * Quem pergunta é o navegador da pessoa, não o servidor: a Wikipédia aceita isso,
 * e recusa muitas consultas vindas dos endereços compartilhados da hospedagem.
 */
async function wikipedia(params: Record<string, string>) {
  const query = new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", explaintext: "1", inprop: "url", origin: "*", maxage: "86400", smaxage: "86400", ...params });
  const ask = async () => {
    const response = await fetch(`https://pt.wikipedia.org/w/api.php?${query}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`A Wikipédia respondeu ${response.status}`);
    return (await response.json()) as { error?: { code: string }; query?: { pages?: Article[] } };
  };
  let found = await ask();
  // Busca ocupada vem como erro dentro de uma resposta normal, e costuma passar logo.
  if (found.error) {
    await new Promise((done) => setTimeout(done, 1500));
    found = await ask();
  }
  if (found.error) throw new Error(`A Wikipédia respondeu ${found.error.code}`);
  return (found.query?.pages ?? []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}
const intros = (search: string) =>
  wikipedia({ generator: "search", gsrsearch: search, gsrlimit: "6", prop: "extracts|info|pageprops|pageimages", exintro: "1", exlimit: "max", ppprop: "disambiguation", piprop: "thumbnail", pithumbsize: "240", pilicense: "free" });

const WRITER = /(?<!\p{L})(escritora?|autora?|romancista|poeta|poetisa|contista|cronista|dramaturg[oa]|ensaísta|novelista|jornalista|filósof[oa]|teólog[oa]|historiadora?|professora?|psicólog[oa]|psicanalista|psiquiatra|cientista|físic[oa]|economista|sociólog[oa]|antropólog[oa]|roteirista|quadrinista|cartunista|ilustradora?|pastora?|padre|bispo|médic[oa]|advogad[oa]|empresári[oa]|biólog[oa]|matemátic[oa]|polític[oa])(?!\p{L})/iu;
const KIND = /(?<!\p{L})(livros?|romances?|obras?|novelas?|contos?|poemas?|poesias?|ensaios?|coletânea|antologia|autobiografia|biografia|trilogia|peça|tragédia|comédia|mangá|graphic novel|tratado|filme|longa-metragem|telenovela|minissérie|série de televisão|telessérie|álbum|canção|single|jogo|banda)(?!\p{L})/iu;
const NOT_BOOK = /^(filme|longa-metragem|telenovela|minissérie|série de televisão|telessérie|álbum|canção|single|jogo|banda)$/i;
const bareTitle = (title: string) => title.replace(/\s*\([^)]*\)\s*$/, "");
export const surname = (name: string) => titleKey(name.split(/\s+/).filter((w) => !/^(jr|júnior|junior|filho|neto)\.?$/i.test(w)).at(-1) ?? "");

/** O artigo é mesmo sobre este livro: mesmo título, começa dizendo que é um livro e cita o autor. */
export function isBookArticle(page: Article, book: Book) {
  const text = page.extract ?? "";
  if (page.pageprops && "disambiguation" in page.pageprops) return false;
  const [a, b] = [titleKey(bareTitle(page.title)), titleKey(book.title)];
  const same = a === b || (Math.min(a.length, b.length) >= 5 && (b.startsWith(a) || a.startsWith(b)));
  const kind = KIND.exec(text.slice(0, 400))?.[1];
  const who = surname(firstAuthor(book.author));
  return same && kind !== undefined && !NOT_BOOK.test(kind) && who.length > 1 && titleKey(text).includes(who);
}

/** O artigo é de quem escreveu, e não de um xará com outra profissão. */
export function isWriterArticle(page: Article, name: string) {
  const title = bareTitle(page.title);
  if ((page.pageprops && "disambiguation" in page.pageprops) || /^(obras?|lista|prêmio|casa|academia|bibliografia|fundação|instituto|museu|rua|avenida)\s/i.test(title)) return false;
  return sameWriter(title, name) && WRITER.test((page.extract ?? "").slice(0, 500));
}

/** Como o livro nasceu. O enredo fica de fora, para não estragar a leitura. */
const ORIGIN = /contexto|antecedente|hist[óo]ric|hist[óo]ria d[aeo] (public|cria|obra|livro|composi)|produção|criação|escrita|publicação|origem|composição|inspiraç|gênese|desenvolvimento/i;

/** Junta a abertura do artigo com as partes que contam como o livro surgiu. */
export function storyOf(extract: string) {
  const [intro = "", ...rest] = extract.split(/^(?===[^=])/m);
  const parts = rest.flatMap((section) => {
    const [, name = "", body = ""] = section.match(/^==\s*([^=]+?)\s*==\s*\n([\s\S]*)$/) ?? [];
    if (!ORIGIN.test(name) || /enredo|sinopse|persona|recepção/i.test(name)) return [];
    const text = body.replace(/^=+.*=+\s*$/gm, "").replace(/\n{2,}/g, "\n").trim();
    return text.length >= 80 ? [shorten(text, 1500)] : [];
  });
  return shorten([intro.trim().replace(/\n{2,}/g, "\n"), ...parts].join("\n\n"), 3500);
}

/** Como o livro surgiu, segundo a Wikipédia. */
export async function storyFrom(book: Book): Promise<Passage | null> {
  if (!book.author) return null;
  const title = book.title.split(/\s*[:(]/)[0]!.replace(/["\\]/g, " ") || book.title;
  const found = (await intros(`intitle:"${title}" ${firstAuthor(book.author)}`)).filter((p) => isBookArticle(p, book));
  const best = found.find((p) => titleKey(bareTitle(p.title)) === titleKey(book.title)) ?? found[0];
  if (!best) return null;
  const [full] = await wikipedia({ titles: best.title, prop: "extracts|info" });
  return { text: storyOf(full?.extract ?? best.extract!), source: "Wikipédia", url: best.fullurl ?? null };
}

/** Quem escreveu, segundo a Wikipédia. */
export async function writerFrom(book: Book): Promise<Writer | null> {
  const name = firstAuthor(book.author);
  if (!sameWriter(name, name)) return null;
  const found = (await intros(name.replace(/["\\:]/g, " "))).filter((p) => isWriterArticle(p, name));
  const best = found.find((p) => titleKey(bareTitle(p.title)) === titleKey(name)) ?? found[0];
  if (!best) return null;
  const image = best.thumbnail?.source;
  return {
    name: bareTitle(best.title),
    text: shorten(best.extract!.trim().replace(/\n{2,}/g, "\n"), 1800),
    source: "Wikipédia",
    url: best.fullurl ?? null,
    image: image && /^https:\/\/\w+\.wikimedia\.org\//.test(image) ? image : null,
  };
}

