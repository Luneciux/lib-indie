// Os áudios que o app aceita, gravados na hora ou mandados do celular. Serve para a tela e para o servidor.

/** O áudio da avaliação fica guardado no banco, então é pequeno. */
export const MAX_AUDIO = 2_000_000;
/** O da resenha não sai do aparelho: serve para a pessoa levar a uma IA de fora. */
export const MAX_ESSAY_AUDIO = 20_000_000;

/** Tipo certo de cada nome que os celulares usam, e a extensão do arquivo. */
const KINDS = [
  { type: "audio/webm", ext: "webm", also: ["webm"] },
  { type: "audio/mp4", ext: "m4a", also: ["m4a", "x-m4a", "mp4", "mp4a-latm"] },
  { type: "audio/ogg", ext: "ogg", also: ["ogg", "opus", "oga"] },
  { type: "audio/mpeg", ext: "mp3", also: ["mpeg", "mp3", "mpga"] },
  { type: "audio/wav", ext: "wav", also: ["wav", "x-wav", "wave", "vnd.wave"] },
  { type: "audio/flac", ext: "flac", also: ["flac", "x-flac"] },
];

const kindOf = (file: { type: string; name: string }) => {
  const [group, name] = file.type.split(";")[0]!.trim().toLowerCase().split("/");
  // Alguns celulares mandam o arquivo sem tipo, ou com um genérico: aí vale a extensão.
  const said = group === "audio" ? name : !group || group === "application" ? file.name.split(".").pop()!.toLowerCase() : undefined;
  return KINDS.find((k) => k.also.includes(said ?? ""));
};

export const audioType = (file: { type: string; name: string }) => kindOf(file)?.type ?? null;
export const audioExt = (file: { type: string; name: string }) => kindOf(file)?.ext ?? "webm";

/** O que impede de usar o arquivo, em palavras, ou null. */
export function audioProblem(file: { type: string; name: string; size: number }, max: number): string | null {
  if (!kindOf(file)) return "Esse formato não funciona aqui. Mande um áudio MP3, M4A, OGG, OPUS ou WAV.";
  if (file.size > max) return `O áudio ficou grande demais. O limite é de ${max / 1_000_000} MB.`;
  return null;
}
