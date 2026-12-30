import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { FEATURES } from "@/lib/features";
import { TOOLS } from "@/components/tools";
import { idOf, NEWS, newsByDay } from "@/lib/news";

test("cada novidade, função e ferramenta leva a uma tela que existe", () => {
  const links = [...NEWS, ...TOOLS, ...FEATURES.flatMap((g) => g.items)].flatMap((x) => (x.href ? [x.href] : []));
  // As três listas prontas usam a tela das listas criadas.
  const file = (href: string) => href.replace(/^\/listas\/(ja-li|quero-ler|estou-lendo)(?=$|[/?#])/, "/listas/[id]");
  expect(links.filter((href) => !existsSync(`src/app${file(href).replace(/[?#].*/, "")}/page.tsx`))).toEqual([]);
});

test("nenhuma novidade se repete, e os dias vão do mais novo ao mais antigo", () => {
  expect(new Set(NEWS.map(idOf)).size).toBe(NEWS.length);
  const days = newsByDay().map((d) => d.day);
  expect(days).toEqual([...new Set(days)].sort().reverse());
  expect(newsByDay().flatMap((d) => d.items)).toHaveLength(NEWS.length);
});
