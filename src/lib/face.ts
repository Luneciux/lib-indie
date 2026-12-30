import { CHARACTERS, PLAIN } from "./characters";
import { UserError } from "./library";

export const MAX_PHOTO = 400_000;
/** Foto nova, null para tirar, ou um personagem no lugar dela. Sem nenhum dos dois, fica como está. */
export type Face = { photo?: Uint8Array | null; character?: string };

/** Recusa o que não é uma foto JPEG pequena ou um personagem do app. */
export function checkFace({ photo, character }: Face) {
  if (character && !CHARACTERS.some((c) => c.id === character || PLAIN + c.id === character)) throw new UserError("Esse personagem não existe mais. Escolha outro.");
  if (photo && (photo.byteLength > MAX_PHOTO || photo[0] !== 0xff || photo[1] !== 0xd8 || photo[2] !== 0xff))
    throw new UserError("Essa foto não funciona aqui. Tente outra.");
}
