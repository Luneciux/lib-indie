// O que é cada plano, em um título e uma frase. Vale para a lista de planos e para o topo de cada um.
import { BIBLE } from "./bible";
import { readyPlan } from "./ready-plans";
import { formatDay } from "./dates";

type Plan = { pace: number | null; booksEndsOn: string | null; items: unknown[]; bibleBooks: string[]; bibleTimeline: boolean; bibleMixed: boolean; bibleReady?: string | null };
const MAIN = BIBLE.filter((b) => b.part !== "deutero").map((b) => b.id);

function bibleKind(plan: Plan) {
  const ready = readyPlan(plan.bibleReady);
  if (ready) return { title: `Plano ${ready.name}`, text: ready.about };
  if (plan.bibleTimeline) return { title: "Leitura bíblica cronológica", text: "Os acontecimentos na ordem em que ocorreram, passando de um livro para outro." };
  if (plan.bibleMixed) return { title: "Antigo e Novo Testamento juntos", text: "Um pouco de cada Testamento, e os dois terminam ao mesmo tempo." };
  if (MAIN.every((id) => plan.bibleBooks.includes(id))) return { title: "Leitura da Bíblia inteira", text: "Do Gênesis ao Apocalipse, um livro depois do outro." };
  const n = plan.bibleBooks.length;
  return { title: n === 1 ? `Leitura de ${BIBLE.find((b) => b.id === plan.bibleBooks[0])!.name}` : `Leitura de ${n} livros da Bíblia`, text: "Só os livros escolhidos, na ordem da Bíblia." };
}

export function planKind(plan: Plan) {
  const bible = plan.bibleBooks.length ? bibleKind(plan) : null;
  if (plan.pace === null) return bible ?? { title: "Plano de leitura", text: "" };
  const until = plan.booksEndsOn ? ` até ${formatDay(plan.booksEndsOn)}` : "";
  if (!bible) return { title: "Roadmap de livros", text: `Seus livros${until}, com as páginas divididas entre grandes e pequenos.` };
  return { title: `${bible.title}, com livros`, text: `${bible.text} Junto, os seus livros${until}.` };
}
