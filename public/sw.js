// Deixa o app abrir sem internet. Com internet, tudo vem da rede, como sempre.
// Quem escolhe e guarda as telas é src/lib/offline.ts: aqui elas só são entregues.
const FILES = "arquivos";
const PAGES = "paginas";
const IMAGES = "imagens";
const MAX_IMAGES = 400;
const FALLBACK = "/sem-internet";
/** Com sinal ruim, quem tem uma cópia não espera para sempre. */
const PATIENCE = 8000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const find = async (name, request, options) => (await caches.open(name)).match(request, { ignoreVary: true, ...options });

/** A rede primeiro. Se ela falhar, ou demorar demais, a cópia. */
async function fresh(event, request, copy) {
  const network = fetch(request);
  const saved = await copy();
  if (!saved) return network;
  let timer;
  const late = new Promise((resolve) => (timer = setTimeout(() => resolve(saved), PATIENCE)));
  try {
    return await Promise.race([network, late]);
  } catch {
    return saved;
  } finally {
    clearTimeout(timer);
    event.waitUntil(network.then(() => {}, () => {}));
  }
}

async function page(event) {
  const { request } = event;
  const url = new URL(request.url);
  try {
    return await fresh(event, request, async () => (await find(PAGES, url.href)) ?? (await find(PAGES, url.origin + url.pathname)) ?? (url.pathname === FALLBACK ? find(FILES, FALLBACK) : undefined));
  } catch (error) {
    // Sem rede e sem cópia desta tela: mostra o que dá para abrir.
    if (await find(FILES, FALLBACK)) return Response.redirect(`${FALLBACK}?de=${encodeURIComponent(url.pathname)}`, 302);
    throw error;
  }
}

/** O nome destes arquivos muda junto com o conteúdo, então a cópia sempre serve. */
async function lasting(request) {
  const saved = await find(FILES, request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(FILES)).put(request, response.clone()).catch(() => {});
  return response;
}

async function image(event) {
  const { request } = event;
  const response = await fresh(event, request, () => find(IMAGES, request));
  if (response.status === 200) event.waitUntil(keepImage(request, response.clone()).catch(() => {}));
  return response;
}

async function keepImage(request, response) {
  const cache = await caches.open(IMAGES);
  if (await cache.match(request, { ignoreVary: true })) return;
  await cache.put(request, response);
  const all = await cache.keys();
  // As mais antigas saem primeiro.
  await Promise.all(all.slice(0, Math.max(0, all.length - MAX_IMAGES)).map((old) => cache.delete(old)));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") event.respondWith(page(event));
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(lasting(request));
  else if (/^\/(textos|pdfjs)\//.test(url.pathname) || url.pathname === "/offline.json") event.respondWith(fresh(event, request, () => find(FILES, request)));
  else if (request.destination === "image") event.respondWith(image(event));
});
