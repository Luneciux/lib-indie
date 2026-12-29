import { answersFrom } from "@/lib/ai";
import { MAX_AUDIO } from "@/lib/audio";
import { hear } from "@/lib/hear";

export const maxDuration = 60;

/** Escuta o áudio, ou lê o texto, e devolve as respostas que já estão nele e perguntas novas sobre o que a pessoa contou. */
export const POST = (request: Request) => hear(request, { maxAudio: MAX_AUDIO, maxText: 4000, work: (told, book) => answersFrom(book.title, told) });
