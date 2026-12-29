import { AiError, essayFrom } from "@/lib/ai";
import { MAX_ESSAY_AUDIO } from "@/lib/audio";
import { hear } from "@/lib/hear";

export const maxDuration = 60;

/** Escreve um rascunho da resenha com o que a pessoa falou ou anotou. Quem publica é ela, depois de ler. */
export const POST = (request: Request) =>
  hear(request, {
    maxAudio: MAX_ESSAY_AUDIO,
    maxText: 9000,
    work: async (told, book) => {
      const essay = await essayFrom(book, told);
      if (!essay) throw new AiError("A IA não conseguiu escrever agora. Tente de novo.");
      return { essay };
    },
  });
