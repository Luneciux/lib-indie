/** Lê um JSON escrito por uma IA. Alguns apps trocam as aspas retas por curvas ao copiar. */
export function parseLoose(source: string): unknown {
  for (const text of [source, source.replace(/[“”]/g, '"')]) {
    try {
      return JSON.parse(text);
    } catch {}
  }
  return undefined;
}
