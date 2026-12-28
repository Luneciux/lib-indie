import { acceptFamilyInvite, declineFamilyInvite } from "@/app/actions";
import type { getFamilyInvites } from "@/lib/library";
import { ActionForm } from "./action-form";

/** Convites de família que a pessoa recebeu e ainda não respondeu. */
export function FamilyInvites({ invites }: { invites: Awaited<ReturnType<typeof getFamilyInvites>> }) {
  return invites.map((i) => (
    <section key={i.id} className="card notice">
      <h2>
        {i.fromName} chamou você para a família {i.familyName}
      </h2>
      <p className="hint">
        {i.fromEmail}. Se aceitar, você leva a sua casa, e todos passam a ver os livros, os empréstimos e os endereços uns
        dos outros.
      </p>
      <div className="answers">
        <ActionForm action={declineFamilyInvite} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ inviteId: i.id }} />
        <ActionForm action={acceptFamilyInvite} submit="Aceitar" pendingLabel="Entrando…" hidden={{ inviteId: i.id }} />
      </div>
    </section>
  ));
}
