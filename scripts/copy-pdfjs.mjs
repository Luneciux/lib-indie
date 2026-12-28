// O leitor de PDF carrega estes arquivos sob demanda: o worker, fontes e decodificadores de imagem.
import { cp, rm } from "node:fs/promises";

const from = new URL("../node_modules/pdfjs-dist/", import.meta.url);
const to = new URL("../public/pdfjs/", import.meta.url);

await rm(to, { recursive: true, force: true });
await cp(new URL("legacy/build/pdf.worker.min.mjs", from), new URL("pdf.worker.min.mjs", to));
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"])
  await cp(new URL(`${folder}/`, from), new URL(`${folder}/`, to), { recursive: true });
