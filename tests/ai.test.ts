import { afterEach, expect, test, vi } from "vitest";
import { AiLimitError, answersFrom, readShelfPhoto, transcribe } from "@/lib/ai";
import { formatReturn } from "@/lib/dates";
import { parseReview, reviewPrompt } from "@/lib/review-import";
import { parseShelf, SHELF_PROMPT } from "@/lib/shelf-import";

const reply = (body: unknown, status = 200, headers = {}) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status, headers }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
const says = (content: string) => ({ choices: [{ message: { content } }] });
afterEach(() => vi.unstubAllGlobals());

test("a lista que a IA lê da foto passa pela mesma conferência", async () => {
  const fetch = reply(says('{"livros": [{"titulo": "Vidas Secas", "autor": "Graciliano Ramos", "temas": ["Família"], "certeza": false}]}'));
  expect(parseShelf(await readShelfPhoto("data:image/jpeg;base64,AA", SHELF_PROMPT))).toMatchObject([
    { title: "Vidas Secas", themes: ["Família"], sure: false },
  ]);
  expect(JSON.parse(fetch.mock.calls[0]![1].body as string).messages[0].content[1].image_url.url).toMatch(/^data:image/);
});

test("do áudio só valem respostas conhecidas, de 1 a 5", async () => {
  reply({ text: " Adorei o final. " });
  expect(await transcribe(new File(["x"], "a", { type: "audio/webm" }))).toBe("Adorei o final.");
  reply(says('{"geral": 5, "final": 9, "ritmo": null, "nota": 3}'));
  expect(await answersFrom("Vidas Secas", "Adorei")).toEqual({ geral: 5 });
  reply(says("não sei"));
  expect(await answersFrom("Vidas Secas", "Adorei")).toEqual({});
});

test("limite do plano grátis diz qual parte parou e até quando", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  reply({}, 429, { "retry-after": "600" });
  const error = await transcribe(new File(["x"], "a", { type: "audio/webm" })).catch((e: unknown) => e);
  if (!(error instanceof AiLimitError)) throw error;
  expect(error.kind).toBe("voz");
  expect(Math.round((error.until.getTime() - Date.now()) / 60_000)).toBe(10);
});

test("quando a IA volta, em palavras", () => {
  const now = new Date("2026-12-28T15:00:00Z");
  expect(formatReturn(new Date("2026-12-28T15:01:00Z"), now)).toBe("em instantes");
  expect(formatReturn(new Date("2026-12-28T17:32:00Z"), now)).toBe("às 14:32");
  expect(formatReturn(new Date("2026-12-29T12:00:00Z"), now)).toBe("em 29 de dez., às 09:00");
});

test("prompt da avaliação leva a opinião escrita, e a resposta de outra IA é lida com texto em volta", () => {
  const book = { title: "Vidas Secas", author: "Graciliano Ramos" };
  expect(reviewPrompt(book, " Achei lindo ")).toContain("<opiniao>\nAchei lindo\n</opiniao>");
  expect(reviewPrompt(book, "")).toContain("só peça a minha opinião");
  expect(parseReview('Claro!\n```json\n{“texto”: “Lindo”, “geral”: 5, “final”: null, “ritmo”: 8}\n```')).toEqual({
    comment: "Lindo",
    answers: { geral: 5 },
  });
  expect(parseReview("não sei")).toBeNull();
  expect(parseReview('{"outra": 1}')).toBeNull();
});
