import { notFound } from "next/navigation";
import { PlanMaker } from "@/components/plan-maker";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getBibleReads } from "@/lib/bible-reads";
import { getRoadmap } from "@/lib/roadmaps";
import { requireUser } from "@/lib/session";

export default async function EditarPlano({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/planos/${id}/editar`);
  const [plan, reads] = await Promise.all([getRoadmap(getDb(), user.id, id), getBibleReads(getDb(), user.id)]);
  if (!plan) notFound();
  return (
    <Screen block back={`/planos/${id}`} title="Mudar o plano">
      <PlanMaker
        bible={plan.bibleBooks.length > 0}
        mode={plan.pace === null ? "biblia" : plan.bibleBooks.length ? "juntos" : "livros"}
        start={plan.startsOn}
        today={plan.today}
        reads={reads}
        editing={{
          id,
          count: plan.items.length,
          due: plan.books?.due ?? 0,
          settings: { name: plan.name, startsOn: plan.startsOn, weekdays: plan.weekdays, pace: plan.pace, booksEndsOn: plan.booksEndsOn, bible: plan.bibleBooks, bibleEndsOn: plan.bibleEndsOn, bibleMixed: plan.bibleMixed, bibleTimeline: plan.bibleTimeline, bibleReady: plan.bibleReady, bibleAgain: plan.bibleAgain },
        }}
      />
    </Screen>
  );
}
