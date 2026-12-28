import { FamilyInvites } from "@/components/family-invites";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getFamilyInvites } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Avisos() {
  const user = await requireUser("/avisos");
  const invites = await getFamilyInvites(getDb(), user.id);
  return (
    <Screen tone="lilac" title="Avisos">
      <FamilyInvites invites={invites} />
      {invites.length === 0 && <p className="empty">Nada por aqui. Convites de família aparecem nesta tela.</p>}
    </Screen>
  );
}
