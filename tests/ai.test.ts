import { afterEach, expect, test, vi } from "vitest";
import { answersFrom, readShelfPhoto, transcribe } from "@/lib/ai";
import { parseShelf, SHELF_PROMPT } from "@/lib/shelf-import";

const reply = (body: unknown, status = 200) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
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

test("limite do plano grátis vira um aviso claro", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  reply({}, 429);
  await expect(transcribe(new File(["x"], "a", { type: "audio/webm" }))).rejects.toThrow("limite grátis");
});
