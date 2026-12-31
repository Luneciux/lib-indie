import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import { TrailMaker } from "@/components/trail-maker";
import { getDb } from "@/db";
import { today } from "@/lib/dates";
import { isTrailBook, trailOf } from "@/lib/knowledge-trails";
import { getCandidates } from "@/lib/plan-candidates";
import { defaultStart } from "@/lib/plan-days";
import { requireUser } from "@/lib/session";

/** Uma trilha pronta, com o que a pessoa já leu, tem ou ainda precisa achar. */
export default async function Trilha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trail = trailOf(id);
  if (!trail) notFound();
  const user = await requireUser(`/planos/trilha/${id}`);
  const mine = await getCandidates(getDb(), user.id);
  const stages = trail.stages.map((s) => ({
    name: s.name,
    books: s.books.map((b) => {
      const same = mine.filter((c) => isTrailBook(c, b));
      const found = same.find((c) => c.read) ?? same.find((c) => c.house?.mine) ?? same.find((c) => c.bookId) ?? same[0];
      const place = found?.read ? "Já li" : found?.house?.mine ? "Tenho em casa" : found?.bookId ? (found.house ? "Com a família" : "Na estante") : "Ainda não tenho";
      return { ...b, title: found?.title ?? b.title, author: found?.author || b.author, coverUrl: found?.coverUrl ?? null, bookId: found?.bookId ?? null, place, read: found?.read ?? false, wanted: found?.wanted ?? false };
    }),
  }));
  return (
    <Screen block back="/planos/novo" title={trail.name} tagline={trail.about}>
      <TrailMaker name={trail.name} stages={stages} start={defaultStart(today())} today={today()} />
    </Screen>
  );
}
