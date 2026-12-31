import { afterEach, expect, test, vi } from "vitest";
import { READABLE } from "@/lib/bible-text";
import { nviChapter } from "@/lib/nvi";
import { lettersIn, parseNvi, passageId, sliceLines, versesIn } from "@/lib/nvi-text";

// O formato é o da YouVersion; as frases são inventadas.
const v = (n: number) => `<span class="yv-v" v="${n}"></span><span class="yv-vlbl">${n}</span>`;
const HTML = `<div><div class="cl yv-h">Canto 3<span class="yv-n f"><span class="fr">3 </span><span class="ft">Sobre o título.</span></span></div><div class="d">De alguém.</div><div class="q1">${v(1)} <span class="nd">Senhor</span>, primeira linha,</div><div class="q2">segunda &amp; linha.<span class="yv-n f"><span class="fr">3.1 </span><span class="ft">Ou <span class="tl">outra</span></span></span></div><div class="s1 yv-h">Um título</div><div class="p">${v(2)}Frase dois. ${v(3)}Frase três.</div><div class="p">Ainda a três.</div><div class="p">${v(4)}<span class="yv-n f"><span class="ft">Só a nota.</span></span></div></div>`;
const lines = parseNvi(HTML);

test("as linhas guardam o tipo, os versículos e as notas", () => {
  expect(lines.map((l) => l.kind)).toEqual(["cl", "d", "q1", "q2", "s1", "p", "p", "p"]);
  expect(lines.map((l) => l.head)).toEqual([true, false, false, false, true, false, false, false]);
  expect(lines[2]!.parts).toEqual([{ verse: 1, label: "1", pieces: [{ text: " " }, { text: "Senhor", style: "nd" }, { text: ", primeira linha," }] }]);
  expect(lines[3]!.parts).toEqual([{ verse: 1, pieces: [{ text: "segunda & linha." }, { note: [{ text: "3.1 ", style: "fr" }, { text: "Ou ", style: "ft" }, { text: "outra", style: "ft tl" }] }] }]);
  expect(lines[5]!.parts.map((p) => [p.verse, p.label])).toEqual([[2, "2"], [3, "3"]]);
  expect(lines[6]!.parts.map((p) => [p.verse, p.label])).toEqual([[3, undefined]]);
  expect(versesIn(lines)).toEqual([1, 2, 3, 4]);
});

test("nenhuma letra se perde, nem em marcação que o app não conhece", () => {
  const plain = (html: string) => html.replace(/<[^>]+>/g, "").replace("&amp;", "&");
  expect(lettersIn(lines)).toBe(plain(HTML));
  const odd = `<div><table><tr><td>a</td><td>b</td></tr></table>solto<div class="novo"><b>c</b><i class="x">d</i></div></div>`;
  expect(lettersIn(parseNvi(odd))).toBe("absolto" + "cd");
});

test("o trecho de um plano leva só os títulos que abrem algo nele", () => {
  expect(sliceLines(lines, 1, 1).map((l) => l.kind)).toEqual(["cl", "d", "q1", "q2"]);
  expect(sliceLines(lines, 2, 2).map((l) => l.kind)).toEqual(["s1", "p"]);
  const rest = sliceLines(lines, 3, Infinity);
  expect(rest.map((l) => l.kind)).toEqual(["p", "p", "p"]);
  expect(versesIn(rest)).toEqual([3, 4]);
});

test("cada livro tem o seu código", () => {
  const id = (book: string, chapter: number) => passageId({ book, chapter }, READABLE);
  expect([id("gn", 1), id("jo", 42), id("joao", 3), id("jd", 1), id("ap", 22)]).toEqual(["GEN.1", "JOB.42", "JHN.3", "JUD.1", "REV.22"]);
  expect([id("gn", 51), id("tb", 1), id("gn", 1.5)]).toEqual([null, null, null]);
});

afterEach(() => (vi.unstubAllGlobals(), vi.unstubAllEnvs()));
test("o capítulo vem com o aviso de direitos, e sem ele não aparece", async () => {
  vi.stubEnv("YOUVERSION_APP_KEY", "chave");
  let copyright = "© Biblica";
  const asked = vi.fn(async (url: string, _: RequestInit) => Response.json(url.includes("/passages/") ? { content: HTML } : { copyright }));
  vi.stubGlobal("fetch", asked);
  expect(await nviChapter({ book: "joao", chapter: 3 })).toEqual({ lines, copyright });
  const text = asked.mock.calls.find(([url]) => url.includes("JHN.3"))!;
  expect(text[0]).toContain("include_notes=true");
  expect(text[1]).toMatchObject({ next: { revalidate: 86_400 } });
  copyright = "";
  await expect(nviChapter({ book: "joao", chapter: 3 })).rejects.toThrow("direitos");
});

test("no limite da YouVersion, o app espera a hora indicada sem insistir", async () => {
  vi.useFakeTimers();
  vi.stubEnv("YOUVERSION_APP_KEY", "chave");
  let busy = true;
  const asked = vi.fn(async (url: string) => (busy ? new Response("Rate limit exceeded.", { status: 429, headers: { "retry-after": "300" } }) : Response.json(url.includes("/passages/") ? { content: HTML } : { copyright: "©" })));
  vi.stubGlobal("fetch", asked);
  const open = () => nviChapter({ book: "mt", chapter: 28 });
  await expect(open()).rejects.toMatchObject({ seconds: 300 });
  const before = asked.mock.calls.length;
  busy = false;
  vi.advanceTimersByTime(100_000);
  await expect(open()).rejects.toMatchObject({ seconds: 200 });
  expect(asked.mock.calls.length).toBe(before);
  vi.advanceTimersByTime(201_000);
  expect((await open())?.lines).toEqual(lines);
  vi.useRealTimers();
});
