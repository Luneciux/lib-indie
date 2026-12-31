// O que fica guardado no aparelho para o app abrir sem internet. Quem entrega é public/sw.js.
// Só vale para o app instalado: no navegador comum, nada disto liga.
import { flushMarks } from "./offline-marks";
import { listPdfs } from "./pdf-store";

const FILES = "arquivos";
const PAGES = "paginas";
const IMAGES = "imagens";
export const OFFLINE_PAGE = "/sem-internet";
const STAMP = "offline-guardado-em";
const OWNER = "offline-dono";
const VERSION = "offline-versao";
/** De quanto em quanto tempo as telas são guardadas de novo, ao abrir o app. */
const EVERY = 2 * 3_600_000;
/** Telas visitadas, como a de um livro: ficam as últimas. */
const MAX_VISITED = 40;
const OLD_FILE = 14 * 86_400_000;

export type OfflineInfo = { user: string | null; pages: string[]; bible: boolean };
export type Saved = { at: number; bible: boolean; missing: number };
/** Feita por scripts/offline-list.mjs. */
type Lists = { version: string; bible: string[]; pdf: string[] };

const get = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const set = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Sem armazenamento, o app guarda tudo de novo na próxima vez.
  }
};

export const isInstalled = () => !matchMedia("(display-mode: browser)").matches || ("standalone" in navigator && navigator.standalone === true);
export const canSave = () => "serviceWorker" in navigator && "caches" in window && process.env.NODE_ENV === "production";
/** A conta de quem são as telas guardadas. */
export const offlineOwner = () => get(OWNER);
export function lastSaved(): Saved | null {
  try {
    return JSON.parse(get(STAMP) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}

/** Os arquivos que uma tela usa: scripts, estilos e fontes. Na Vercel eles ficam em static/immutable. */
export const assetsIn = (text: string) => [...new Set([...text.matchAll(/static\/(?:immutable\/)?(?:chunks|css|media)\/[\w~./-]+\.(?:js|css|woff2)/g)].map(([path]) => `/_next/${path}`))];

/** As fontes de um estilo, que as cita por um caminho relativo a ele. */
export const fontsIn = (css: string, path: string) => [...new Set([...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map(([, font]) => new URL(font!, `https://x${path}`).pathname))];

/** Uma tela que quebrou no servidor, ou que só manda para outra, não serve de cópia. */
export const isWhole = (html: string) => html.includes("</html>") && !/\$RX\("|NEXT_REDIRECT|__next_error__/.test(html);

const matches = { ignoreVary: true };

async function keepFile(cache: Cache, path: string, again = false) {
  const saved = again ? undefined : await cache.match(path, matches);
  if (saved) return saved;
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  await cache.put(path, response.clone());
  return response;
}

async function keepAssets(html: string) {
  const files = await caches.open(FILES);
  const assets = assetsIn(html);
  // Sem os scripts, a tela abriria morta. Se o endereço deles mudar de novo, é melhor falhar aqui.
  if (!assets.length) throw new Error("Tela sem arquivos reconhecidos");
  await Promise.all(
    assets.map(async (path) => {
      const response = await keepFile(files, path);
      if (path.endsWith(".css")) await Promise.all(fontsIn(await response.text(), path).map((font) => keepFile(files, font)));
    }),
  );
}

/** Guarda uma tela com a hora, que aparece no aviso de quem a abre sem internet. */
async function keepPage(path: string, into = PAGES) {
  const response = await fetch(path, { headers: { accept: "text/html" }, cache: "no-store" });
  const cache = await caches.open(into);
  if (response.status === 404 || response.redirected) return void (await cache.delete(path, matches));
  const html = await response.text();
  if (!response.ok || !isWhole(html)) throw new Error(`Tela ${path}: ${response.status}`);
  await keepAssets(html);
  // Apagar antes põe a tela no fim da fila das mais antigas.
  await cache.delete(path, matches);
  await cache.put(path, new Response(html.replace("<html ", `<html data-saved="${Date.now()}" `), { headers: { "content-type": "text/html; charset=utf-8" } }));
}

export const readerOf = (bookId: string) => `/ler/${bookId}`;
/** Telas que valem guardar quando a pessoa passa por elas. */
const isVisitWorthy = (path: string) => /^\/(livro|listas|planos)\/[^/]+$/.test(path) && path !== "/planos/novo";

let visits = new Map<string, number>();
/** Guarda uma tela que a pessoa abriu, para ela abrir de novo sem internet. */
export async function keepVisited(path: string) {
  if (!offlineOwner() || !isVisitWorthy(path) || Date.now() - (visits.get(path) ?? 0) < EVERY) return;
  visits.set(path, Date.now());
  await keepPage(path);
  const cache = await caches.open(PAGES);
  const visited = (await cache.keys()).filter((r) => /^\/livro\//.test(new URL(r.url).pathname));
  await Promise.all(visited.slice(0, Math.max(0, visited.length - MAX_VISITED)).map((r) => cache.delete(r)));
}

const getLists = async () => (await (await fetch("/offline.json", { cache: "no-store" })).json()) as Lists;

async function keepPdfReader(files: string[], again: boolean) {
  const cache = await caches.open(FILES);
  for (const file of files) await keepFile(cache, file, again);
  // O programa que desenha as páginas só é pedido ao abrir um PDF. Pedir agora faz ele passar pelo guarda.
  await import("pdfjs-dist/legacy/build/pdf.mjs");
}

/** Depois de pôr um PDF novo, o leitor dele já fica pronto para abrir sem internet. */
export async function keepPdf(bookId: string) {
  if (!canSave() || !offlineOwner()) return;
  const lists = await getLists();
  await Promise.all([keepPage(readerOf(bookId)), keepPdfReader(lists.pdf, false)]);
}

/** Joga fora os arquivos de versões antigas do app que nenhuma tela guardada usa mais. */
async function sweep() {
  const [files, pages] = await Promise.all([caches.open(FILES), caches.open(PAGES)]);
  const used = new Set<string>();
  for (const cache of [files, pages])
    for (const request of await cache.keys())
      if (cache === pages || new URL(request.url).pathname === OFFLINE_PAGE) for (const path of assetsIn((await (await cache.match(request, matches))?.text()) ?? "")) used.add(path);
  for (const request of await files.keys()) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/_next/static/") || used.has(pathname) || pathname.endsWith(".woff2")) continue;
    const born = Date.parse((await files.match(request, matches))?.headers.get("date") ?? "");
    if (Date.now() - born > OLD_FILE) await files.delete(request);
  }
}

let working: Promise<Saved | null> | null = null;
/** Guarda tudo o que abre sem internet. Sem force, só quando a última vez já faz tempo. */
export function saveAll(force = false, onStep: (done: number, of: number) => void = () => {}) {
  working ??= run(force, onStep).finally(() => (working = null));
  return working;
}

async function run(force: boolean, onStep: (done: number, of: number) => void): Promise<Saved | null> {
  if (!canSave()) return null;
  const before = lastSaved();
  if (!force && before && !before.missing && Date.now() - before.at < EVERY) return before;
  await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  await keepPage(OFFLINE_PAGE, FILES);
  const info = (await (await fetch("/api/offline", { cache: "no-store" })).json()) as OfflineInfo;
  if (!info.user) return null;
  // Outra conta entrou neste aparelho: as telas da anterior saem.
  if (offlineOwner() && offlineOwner() !== info.user) await forgetAll();
  set(OWNER, info.user);
  // Sem isto, o aparelho pode apagar tudo quando faltar espaço.
  await navigator.storage?.persist?.().catch(() => false);

  const lists = await getLists();
  const changed = get(VERSION) !== lists.version;
  const pdfs = await listPdfs().catch(() => []);
  const files = await caches.open(FILES);
  const jobs: (() => Promise<unknown>)[] = [
    ...info.pages.map((path) => () => keepPage(path)),
    ...pdfs.map((p) => () => keepPage(readerOf(p.bookId))),
    ...(pdfs.length ? [() => keepPdfReader(lists.pdf, changed)] : []),
    ...(info.bible ? lists.bible.map((path) => () => keepFile(files, path, changed)) : []),
    // As palavras no original também são um arquivo que só vem quando o leitor pede.
    ...(info.bible ? [() => import("./bible-words")] : []),
  ];
  let done = 0;
  let missing = 0;
  onStep(0, jobs.length);
  const next = async (): Promise<void> => {
    const job = jobs.shift();
    if (!job) return;
    await job().catch((error: unknown) => {
      missing++;
      console.warn("Não guardado:", error);
    });
    onStep(++done, done + jobs.length);
    return next();
  };
  // Poucas de cada vez, para não atrapalhar quem está usando o app.
  await Promise.all([next(), next(), next()]);
  // Quem saiu da conta no meio do caminho não deixa telas para trás.
  if (offlineOwner() !== info.user) return void (await forgetPages()), null;
  await sweep().catch(() => {});
  const saved: Saved = { at: Date.now(), bible: info.bible, missing };
  set(STAMP, JSON.stringify(saved));
  if (!missing) set(VERSION, lists.version);
  return saved;
}

const forgetPages = () => ("caches" in window ? Promise.all([caches.delete(PAGES), caches.delete(IMAGES)]) : Promise.resolve([]));

/** Ao sair da conta: nenhuma tela dela fica no aparelho. */
export async function forgetAll() {
  set(STAMP, null);
  set(OWNER, null);
  visits = new Map();
  await forgetPages().catch(() => {});
}

/** As telas guardadas, sem as dos PDFs. */
export async function savedPages(): Promise<string[]> {
  if (!("caches" in window)) return [];
  return (await (await caches.open(PAGES)).keys()).map((r) => new URL(r.url)).map((u) => u.pathname + u.search);
}

/** Manda o que foi marcado sem internet. true: algo novo chegou ao servidor. */
export const sendWaiting = () => flushMarks(offlineOwner());
