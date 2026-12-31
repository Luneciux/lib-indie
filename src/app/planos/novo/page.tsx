import { GoalPicker } from "@/components/goal-picker";
import { PlanMaker, type PlanMode } from "@/components/plan-maker";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getBibleReads } from "@/lib/bible-reads";
import { today } from "@/lib/dates";
import { getCandidates } from "@/lib/plan-candidates";
import { defaultStart } from "@/lib/plan-days";
import { getGoals } from "@/lib/goals";
import { getReadShelf } from "@/lib/reading";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

export default async function NovoPlano({ searchParams }: { searchParams: Promise<{ modo?: string }> }) {
  const { modo } = await searchParams;
  const asked: PlanMode = modo === "biblia" || modo === "livros" ? modo : "juntos";
  const user = await requireUser(modo ? `/planos/novo?modo=${asked}` : "/planos/novo");
  const [reads, books, bible, goals, shelf] = await Promise.all([getBibleReads(getDb(), user.id), getCandidates(getDb(), user.id), showsBible(getDb(), user.id), getGoals(getDb(), user.id), getReadShelf(getDb(), user.id)]);
  const free = shelf
    .filter((b) => !goals.some((g) => g.bookId === b.readingId))
    .sort((a, b) => Number(b.reading) - Number(a.reading))
    .map((b) => ({ id: b.readingId ?? b.id, title: b.title, author: b.author, coverUrl: b.coverUrl, reading: b.reading }));
  return (
    <Screen block back="/planos" title="Novo plano">
      <PlanMaker bible={bible} mode={bible ? asked : "livros"} start={defaultStart(today())} today={today()} reads={reads} books={books} single={
        <Sheet title="Escolha o livro" triggerClass="card single" trigger={<><b>Um livro só</b><small>Uma meta por dia, em capítulos, páginas ou minutos</small></>}>
          <GoalPicker books={free} />
        </Sheet>
      } />
    </Screen>
  );
}
