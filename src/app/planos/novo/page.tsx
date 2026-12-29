import { PlanMaker, type PlanMode } from "@/components/plan-maker";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getBibleReads } from "@/lib/bible-reads";
import { today } from "@/lib/dates";
import { getCandidates } from "@/lib/plan-candidates";
import { defaultStart } from "@/lib/plan-days";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

export default async function NovoPlano({ searchParams }: { searchParams: Promise<{ modo?: string }> }) {
  const { modo } = await searchParams;
  const asked: PlanMode = modo === "biblia" || modo === "livros" ? modo : "juntos";
  const user = await requireUser(modo ? `/planos/novo?modo=${asked}` : "/planos/novo");
  const [reads, books, bible] = await Promise.all([getBibleReads(getDb(), user.id), getCandidates(getDb(), user.id), showsBible(getDb(), user.id)]);
  return (
    <Screen block back="/planos" title="Novo plano">
      <PlanMaker bible={bible} mode={bible ? asked : "livros"} start={defaultStart(today())} today={today()} reads={reads} books={books} />
    </Screen>
  );
}
