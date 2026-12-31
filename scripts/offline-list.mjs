// A lista dos arquivos que o app guarda no aparelho para funcionar sem internet: os textos da Bíblia e o que o leitor de PDF usa.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../public/", import.meta.url);
const list = async (folder) =>
  (await readdir(new URL(folder, root), { recursive: true, withFileTypes: true }))
    .filter((f) => f.isFile())
    .map((f) => `/${folder}${`${f.parentPath}/${f.name}`.split(`/public/${folder}`)[1].replace(/^\/+/, "")}`)
    .sort();

const bible = await list("textos/");
// Os cmaps são 169 arquivos, quase só para PDFs em chinês, japonês e coreano. Esses precisam de internet.
const pdf = (await list("pdfjs/")).filter((path) => !path.startsWith("/pdfjs/cmaps/"));
const hash = createHash("sha256");
for (const path of [...bible, ...pdf]) hash.update(path).update(await readFile(new URL(`.${path}`, root)));
/** Muda quando algum arquivo muda: só aí o aparelho baixa de novo. */
const version = hash.digest("hex").slice(0, 12);

await writeFile(new URL("offline.json", root), JSON.stringify({ version, bible, pdf }));
