import { redirect } from "next/navigation";
import { amount } from "@/components/badge-grid";
import { BadgeSharer } from "@/components/badge-sharer";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getProgress } from "@/lib/checkins";
import { requireUser } from "@/lib/session";

/** A imagem de uma badge para o Instagram, com uma foto do momento. */
export default async function CompartilharBadge({ searchParams }: { searchParams: Promise<{ badge?: string }> }) {
  const { badge: id } = await searchParams;
  const user = await requireUser("/perfil/badges");
  const { badges } = await getProgress(getDb(), user.id, { mine: true });
  const b = badges.find((x) => x.id === id);
  if (!b?.level) redirect("/perfil/badges");
  const { icon, tone, level, about } = b;
  return (
    <Screen block back="/perfil/badges" title="Compartilhar" tagline="Uma foto do momento e a sua badge">
      <BadgeSharer badge={{ name: b.name!, about, icon, tone, level, amount: amount(b.now, b) }} note={"times" in b ? (b.times.findLast((t) => t.note)?.note ?? "") : ""} />
    </Screen>
  );
}
