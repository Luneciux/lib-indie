import { BookChanges } from "@/components/book-changes";
import { ChallengeInvites } from "@/components/challenge-invites";
import { LoanNotices } from "@/components/loan-notices";
import { Notices } from "@/components/notices";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getChallengeInvites } from "@/lib/checkins";
import { getBookChanges } from "@/lib/house-edits";
import { getLoanNotices } from "@/lib/lending";
import { getNotices } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Avisos() {
  const user = await requireUser("/avisos");
  const [notices, loans, changes, challenges] = await Promise.all([
    getNotices(getDb(), user.id), getLoanNotices(getDb(), user.id), getBookChanges(getDb(), user.id), getChallengeInvites(getDb(), user.id),
  ]);
  return (
    <Screen block title="Avisos">
      <LoanNotices notices={loans} me={user.id} />
      <Notices notices={notices} />
      <ChallengeInvites invites={challenges} />
      <BookChanges changes={changes} />
      {notices.count + loans.count + changes.length + challenges.length === 0 && (
        <p className="empty">Nada por aqui. Convites, disputas de leitura, pedidos de amizade, livros para devolver, mudanças nos seus livros e a sua vez na fila aparecem nesta tela.</p>
      )}
    </Screen>
  );
}
