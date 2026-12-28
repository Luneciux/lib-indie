import { History } from "@/components/history";
import { LoanTabs } from "@/components/loan-tabs";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { formatDate, formatMonth } from "@/lib/dates";
import { getHistory, householdIds } from "@/lib/library";
import { requireUser } from "@/lib/session";

type Props = { searchParams: Promise<{ quem?: string | string[] }> };

export default async function Historico({ searchParams }: Props) {
  const user = await requireUser("/emprestados/historico");
  const { quem } = await searchParams;
  const [loans, household] = await Promise.all([getHistory(getDb(), user.id), householdIds(getDb(), user.id)]);

  const items = loans.map((l) => {
    // Livro de fora que eu peguei: a outra pessoa é o dono.
    const fromOutside = !household.includes(l.ownerId);
    const who = fromOutside ? l.ownerName : l.borrowerName;
    const whoId = fromOutside ? `user:${l.ownerId}` : l.borrowerId ? `user:${l.borrowerId}` : null;
    return {
      id: l.id,
      bookId: fromOutside ? null : l.bookId,
      title: l.title,
      author: l.author,
      coverUrl: l.coverUrl,
      who,
      whoKey: whoId ?? (l.personId ? `person:${l.personId}` : `nome:${who.toLowerCase()}`),
      line: fromOutside ? `peguei de ${who}` : `com ${who}`,
      when: l.returnedAt ? `${formatDate(l.lentAt)} a ${formatDate(l.returnedAt)}` : `Desde ${formatDate(l.lentAt)}`,
      month: formatMonth(l.lentAt),
      open: !l.returnedAt,
    };
  });

  return (
    <Screen tone="leaf" title="Histórico" tagline="Quem pegou cada livro, e quando voltou">
      <LoanTabs current="historico" />
      {items.length === 0 ? (
        <p className="empty">Os empréstimos vão aparecer aqui, inclusive depois que o livro voltar.</p>
      ) : (
        <History items={items} initialWho={typeof quem === "string" ? quem : ""} />
      )}
    </Screen>
  );
}
