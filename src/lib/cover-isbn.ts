import type Sharp from "sharp";
import { editionsWithCover, isbnOfGoogleCover, isbnOfLibraryCover, type EditionCover } from "./book-search";

const [W, H] = [24, 36];
/**
 * Abaixo disto não é a mesma capa. Medido com algumas capas de verdade: a mesma torta, recortada ou
 * com outra luz passou de 0,95, e capas diferentes ficaram abaixo de 0,4. Reflexo forte não passa, e o app não chuta.
 */
export const SAME = 0.82;

export type Print = Float64Array[];

/** Um recorte da capa bem pequeno, com o brilho e o contraste descontados. */
async function shrink(sharp: typeof Sharp, image: Buffer, size: { width: number; height: number }, cut: number): Promise<Float64Array | null> {
  const [x, y] = [Math.round(size.width * cut), Math.round(size.height * cut)];
  const { data, info } = await sharp(image)
    .extract({ left: x, top: y, width: size.width - 2 * x, height: size.height - 2 * y })
    .resize(W, H, { fit: "fill", kernel: "cubic" })
    .blur(0.7)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const values = Float64Array.from(data);
  const step = info.channels;
  let power = 0;
  // Cada cor por si: a luz amarela da sala muda a cor toda por igual.
  for (let c = 0; c < step; c++) {
    let sum = 0;
    for (let i = c; i < values.length; i += step) sum += values[i]!;
    const mean = sum / (W * H);
    for (let i = c; i < values.length; i += step) power += (values[i]! -= mean) ** 2;
  }
  // Uma cor só não diz qual livro é.
  return power / values.length < 60 ? null : values.map((v) => v / Math.sqrt(power));
}

/** A capa inteira, sem a margem lisa e com a borda um pouco cortada: uma foto nunca enquadra igual. */
export async function fingerprint(image: Uint8Array | ArrayBuffer): Promise<Print | null> {
  // Só carrega quando há uma foto para comparar. Se faltar no servidor, falha aqui, e não no app todo.
  const { default: sharp } = await import("sharp");
  try {
    const whole = await sharp(image, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(240, 360, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#fff" })
      .toColourspace("srgb")
      .removeAlpha()
      .png()
      .toBuffer({ resolveWithObject: true });
    // Capa lisa pode não ter margem para tirar.
    const trimmed = await sharp(whole.data).trim({ threshold: 25 }).png().toBuffer({ resolveWithObject: true }).catch(() => null);
    const useful = trimmed && trimmed.info.width > whole.info.width * 0.6 && trimmed.info.height > whole.info.height * 0.6;
    const views = [whole, ...(useful ? [trimmed] : [])].flatMap((v) => [0, 0.03, 0.06].map((cut) => shrink(sharp, v.data, v.info, cut)));
    const prints = (await Promise.all(views)).filter((p) => p !== null);
    return prints.length ? prints : null;
  } catch {
    return null;
  }
}

/** De -1 a 1: o quanto duas capas se parecem, no enquadramento em que elas mais combinam. */
export const likeness = (a: Print, b: Print) =>
  Math.max(...a.flatMap((x) => b.map((y) => (x.length === y.length ? x.reduce((total, v, i) => total + v * y[i]!, 0) : 0))));

async function download(url: string): Promise<ArrayBuffer | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { "user-agent": "estante-app/1.0" } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${new URL(url).host} respondeu ${response.status}`);
  const body = await response.arrayBuffer();
  return body.byteLength < 5_000_000 ? body : null;
}

/** A edição com a mesma capa. Quando várias têm a mesma imagem, prefere a impressa e brasileira. */
export function bestMatch(mine: Print, others: { edition: EditionCover; print: Print }[]): string | null {
  const ranked = others.map((o) => ({ ...o, like: likeness(mine, o.print) })).sort((a, b) => b.like - a.like);
  const top = ranked[0]?.like ?? 0;
  if (top < SAME) return null;
  const rank = (e: EditionCover) => (e.ebook ? 0 : 2) + (/^978(85|65)/.test(e.isbn) ? 1 : 0);
  return ranked.filter((r) => top - r.like < 0.015).sort((a, b) => rank(b.edition) - rank(a.edition))[0]!.edition.isbn;
}

type Covered = { title: string; author: string; coverUrl: string };

/**
 * O ISBN da edição que tem esta capa, ou null se nenhum catálogo souber.
 * A capa que veio de um catálogo leva direto ao registro dela. Foto e imagem colada são comparadas com as capas das edições.
 * Falha se um catálogo não respondeu, para tentar de novo outro dia.
 */
export async function isbnByCover(book: Covered, photo: Uint8Array | null): Promise<string | null> {
  const brasil = book.coverUrl.match(/^https:\/\/brasilapi\.com\.br\/api\/isbn\/v1\/(\d{13})$/)?.[1];
  if (brasil) return brasil;
  const library = book.coverUrl.match(/^https:\/\/covers\.openlibrary\.org\/b\/id\/(\d+)-/)?.[1];
  const google = book.coverUrl.startsWith("https://books.google.com/") ? new URL(book.coverUrl).searchParams.get("id") : null;
  const direct = library ? await isbnOfLibraryCover(library) : google ? await isbnOfGoogleCover(google) : null;
  if (direct) return direct;

  // Sem autor, uma capa parecida pode ser de outro livro com o mesmo nome.
  if (!book.author) return null;
  const image = photo ?? (library || google ? await download(book.coverUrl) : null);
  const mine = image && (await fingerprint(image));
  if (!mine) return null;
  const { editions, complete } = await editionsWithCover(book);
  const loaded = await Promise.allSettled(
    editions.map(async (edition) => {
      const data = await download(edition.image);
      const print = data && (await fingerprint(data));
      return print ? [{ edition, print }] : [];
    }),
  );
  const isbn = bestMatch(mine, loaded.flatMap((l) => (l.status === "fulfilled" ? l.value : [])));
  if (!isbn && (!complete || loaded.some((l) => l.status === "rejected"))) throw new Error("Nem todos os catálogos responderam.");
  return isbn;
}
