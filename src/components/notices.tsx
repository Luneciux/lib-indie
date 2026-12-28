import {
  acceptFamilyInvite,
  acceptFriend,
  acceptHouseInvite,
  declineFamilyInvite,
  declineFriend,
  declineHouseInvite,
} from "@/app/actions";
import type { getNotices } from "@/lib/library";
import { ActionForm } from "./action-form";

/** Convites e pedidos que a pessoa recebeu e ainda não respondeu. */
export function Notices({ notices }: { notices: Awaited<ReturnType<typeof getNotices>> }) {
  return (
    <>
      {notices.houses.map((h) => (
        <section key={h.id} className="card notice">
          <h2>
            {h.fromName} disse que vocês moram juntos em {h.houseName}
          </h2>
          <p className="hint">
            {h.fromEmail}. Se aceitar, essa passa a ser a sua casa e você entra nas famílias dela. Os livros continuam sendo
            de cada um.
          </p>
          <div className="answers">
            <ActionForm action={declineHouseInvite} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ houseId: h.id }} />
            <ActionForm action={acceptHouseInvite} submit="Aceitar" pendingLabel="Entrando…" hidden={{ houseId: h.id }} />
          </div>
        </section>
      ))}
      {notices.families.map((i) => (
        <section key={i.id} className="card notice">
          <h2>
            {i.fromName} chamou você para a família {i.familyName}
          </h2>
          <p className="hint">
            {i.fromEmail}. Se aceitar, a sua casa entra nela, e todos passam a ver os livros, os empréstimos e os endereços
            uns dos outros. Se você já tem outra família, continua nela também.
          </p>
          <div className="answers">
            <ActionForm action={declineFamilyInvite} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ inviteId: i.id }} />
            <ActionForm action={acceptFamilyInvite} submit="Aceitar" pendingLabel="Entrando…" hidden={{ inviteId: i.id }} />
          </div>
        </section>
      ))}
      {notices.friends.map((f) => (
        <section key={f.id} className="card notice">
          <h2>{f.fromName} quer ser seu amigo na estante</h2>
          <p className="hint">{f.fromEmail}. Amigos veem os livros um do outro, mas não com quem está cada um.</p>
          <div className="answers">
            <ActionForm action={declineFriend} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ fromId: f.id }} />
            <ActionForm action={acceptFriend} submit="Aceitar" pendingLabel="Aceitando…" hidden={{ fromId: f.id }} />
          </div>
        </section>
      ))}
    </>
  );
}
