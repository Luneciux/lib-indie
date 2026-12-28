import { Notices } from "@/components/notices";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getNotices } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Avisos() {
  const user = await requireUser("/avisos");
  const notices = await getNotices(getDb(), user.id);
  return (
    <Screen block title="Avisos">
      <Notices notices={notices} />
      {notices.families.length + notices.friends.length === 0 && (
        <p className="empty">Nada por aqui. Convites de família e pedidos de amizade aparecem nesta tela.</p>
      )}
    </Screen>
  );
}
