import { expect, test } from "vitest";
import { audioExt, audioProblem, audioType } from "@/lib/audio";
import { essayPrompt, parseEssay } from "@/lib/essay-import";
import { parseReview, reviewPrompt } from "@/lib/review-import";
import { answeredIn, cleanExtras, questionsFor, scoreFrom } from "@/lib/review-score";

test("prompt da avaliação leva a opinião escrita, e a resposta de outra IA é lida com texto em volta", () => {
  const book = { title: "Vidas Secas", author: "Graciliano Ramos" };
  expect(reviewPrompt(book, " Achei lindo ")).toContain("<opiniao>\nAchei lindo\n</opiniao>");
  expect(reviewPrompt(book, "")).toContain("só peça a minha opinião");
  expect(parseReview('Claro!\n```json\n{“texto”: “Lindo”, “geral”: 5, “final”: null, “ritmo”: 8}\n```')).toEqual({
    comment: "Lindo",
    answers: { geral: 5 },
    questions: [],
  });
  expect(parseReview("não sei")).toBeNull();
  expect(parseReview('{"outra": 1}')).toBeNull();
});

test("a IA de fora faz perguntas sobre o que a pessoa contou, e só valem as de assunto conhecido", () => {
  const { answers, questions } = parseReview(
    '{"geral": 4, "perguntas": [{"sobre": "final", "texto": " A morte da Baleia  emocionou você? "}, {"sobre": "capa", "texto": "Gostou da capa?"}, null, {"sobre": "ritmo", "texto": ""}]}',
  )!;
  expect(questions).toEqual([{ id: "ia1", text: "A morte da Baleia emocionou você?", about: "final" }]);
  expect(questionsFor(answers, questions).map((q) => q.id)).toEqual(["ia1", "geral"]);
  expect(questionsFor({}, questions).map((q) => q.id)).toEqual(["geral", "ia1"]);
  expect(questionsFor({}, [])).toHaveLength(7);
  expect(answeredIn({ geral: 4, ia1: 5 }, questions).map((q) => q.answer)).toEqual(["Bastante", "Muito"]);
});

test("várias perguntas sobre o mesmo assunto dividem o peso dele", () => {
  const extras = cleanExtras([
    { about: "final", text: "Um?" },
    { about: "final", text: "Dois?" },
  ]);
  expect(scoreFrom({ geral: 5, final: 1 })).toBe(75);
  expect(scoreFrom({ geral: 5, ia1: 1, ia2: 1 }, extras)).toBe(75);
  expect(scoreFrom({ geral: 5, final: 1, ia1: 3 }, extras)).toBe(81);
  expect(scoreFrom({ ia1: 5 }, extras)).toBe(100);
});

test("a resenha colada vem com título e parágrafos", () => {
  const book = { title: "Vidas Secas", author: "Graciliano Ramos" };
  expect(essayPrompt(book, " Lindo ")).toContain("<opiniao>\nLindo\n</opiniao>");
  expect(parseEssay("**Título: Seco e lindo**\n\nUm.\n\nDois.")).toEqual({ title: "Seco e lindo", body: "Um.\n\nDois." });
  expect(parseEssay("Só um parágrafo.")).toEqual({ title: "", body: "Só um parágrafo." });
  expect(parseEssay("  ")).toBeNull();
});

test("aceita os áudios que os celulares mandam", () => {
  const file = (name: string, type = "", size = 10) => ({ name, type, size });
  expect(audioType(file("opiniao", "audio/webm;codecs=opus"))).toBe("audio/webm");
  expect(audioExt(file("PTT-20261229.opus", "audio/ogg; codecs=opus"))).toBe("ogg");
  expect(audioExt(file("Gravação.m4a", "audio/x-m4a"))).toBe("m4a");
  expect(audioType(file("voz.mp3"))).toBe("audio/mpeg");
  expect(audioType(file("voz.ogg", "application/ogg"))).toBe("audio/ogg");
  expect(audioProblem(file("video.mp4", "video/mp4"), 100)).toContain("formato");
  expect(audioProblem(file("a.mp3", "audio/mpeg", 101), 100)).toContain("grande demais");
  expect(audioProblem(file("a.mp3", "audio/mpeg"), 100)).toBeNull();
});
