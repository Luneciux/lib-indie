import { LoanNotices } from "@/components/loan-notices";
import { Notices } from "@/components/notices";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getLoanNotices } from "@/lib/lending";
import { getNotices } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Avisos() {
  const user = await requireUser("/avisos");
  const [notices, loans] = await Promise.all([getNotices(getDb(), user.id), getLoanNotices(getDb(), user.id)]);
  return (
    <Screen block title="Avisos">
      <LoanNotices notices={loans} />
      <Notices notices={notices} />
      {notices.count + loans.count === 0 && (
        <p className="empty">Nada por aqui. Convites, pedidos de amizade, livros para devolver e a sua vez na fila aparecem nesta tela.</p>
      )}
    </Screen>
  );
}
