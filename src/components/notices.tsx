import Link from "next/link";
import {
  acceptFamilyInvite,
  acceptFamilyRequest,
  acceptFriend,
  acceptHouseInvite,
  acceptHouseRequest,
  declineFamilyInvite,
  declineFamilyRequest,
  declineFriend,
  declineHouseInvite,
  declineHouseRequest,
} from "@/app/actions";
import type { getNotices } from "@/lib/library";
import { ActionForm } from "./action-form";
import { SameHouse } from "./same-house";
import { WithoutBooks } from "./without-books";

/** Convites e pedidos que a pessoa recebeu e ainda não respondeu. */
export function Notices({ notices }: { notices: Awaited<ReturnType<typeof getNotices>> }) {
  return (
    <>
      {notices.houses.map((h) => (
        <section key={h.id} className="card notice">
          <h2>
            {h.merge
              ? `${h.fromName} quer juntar a sua casa com ${h.houseName}`
              : `${h.fromName} disse que vocês moram juntos em ${h.houseName}`}
          </h2>
          <p className="hint">
            {h.fromEmail}. Se aceitar, essa passa a ser a sua casa e você entra nas famílias dela.{" "}
            {h.jointBooks ? "Nesta casa os livros são de todos que moram nela, e os seus também passam a ser." : "Os livros continuam sendo de cada um."} Se vocês não moram juntos, recuse: o convite da família, se houver, continua.
          </p>
          <div className="answers">
            <ActionForm action={declineHouseInvite} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ houseId: h.id }} />
            <ActionForm action={acceptHouseInvite} submit="Aceitar" pendingLabel="Entrando…" hidden={{ houseId: h.id }}>
              {notices.myHouse && <SameHouse name={notices.myHouse.name} checked={h.merge} />}
            </ActionForm>
          </div>
        </section>
      ))}
      {notices.requests.map((r) => (
        <section key={r.id} className="card notice">
          <h2>
            {r.fromName} pediu para morar em {r.houseName}
          </h2>
          <p className="hint">
            {r.fromEmail}. Você responde por essa casa.
            {r.newcomer && " Se aceitar, a pessoa entra também nas famílias da casa e passa a ver os livros, os empréstimos e os endereços. Aceite só quem você conhece."}
            {r.merge && " As duas casas viram uma só, com quem está nelas. Não dá para desfazer."}
          </p>
          <div className="answers">
            <ActionForm action={declineHouseRequest} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ fromId: r.id }} />
            <ActionForm action={acceptHouseRequest} submit="Aceitar" pendingLabel="Aceitando…" hidden={{ fromId: r.id }} />
          </div>
        </section>
      ))}
      {notices.asks.map((a) => (
        <section key={a.id} className="card notice">
          <h2>{a.fromName} pediu para entrar na sua família</h2>
          <p className="hint">
            {a.fromEmail}.{" "}
            {notices.adminOf.length
              ? "Se aceitar, vocês passam a ver os livros, os empréstimos e os endereços uns dos outros. Aceite só quem você conhece."
              : "Só o dono e os admins de uma família aceitam alguém nela. Peça para um deles convidar, ou crie a sua família e volte aqui."}
          </p>
          <div className="answers">
            <ActionForm action={declineFamilyRequest} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ fromId: a.id }} />
            {notices.adminOf.length > 0 ? (
              <ActionForm action={acceptFamilyRequest} submit="Aceitar" pendingLabel="Aceitando…" hidden={{ fromId: a.id, ...(notices.adminOf.length === 1 && { familyId: notices.adminOf[0]!.id }) }}>
                {notices.adminOf.length > 1 && (
                  <label>
                    Em qual família
                    <select name="familyId">
                      {notices.adminOf.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </ActionForm>
            ) : (
              <Link href="/familia" className="button main">
                Abrir Família
              </Link>
            )}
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
            uns dos outros.
          </p>
          {notices.mine.length > 0 && (
            <>
              <p>
                Você já tem a família {notices.mine.map((f) => f.name).join(" e ")}. Dá para juntar as duas em uma só, sem repetir
                casa, pessoa nem livro.
              </p>
              <Link href={`/familia/juntar?convite=${i.id}`} className="button main">
                Comparar e juntar
              </Link>
            </>
          )}
          <div className="answers">
            <ActionForm action={declineFamilyInvite} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ inviteId: i.id }} />
            <ActionForm action={acceptFamilyInvite} submit={notices.mine.length ? "Ficar nas duas" : "Aceitar"} tone={notices.mine.length ? "quiet" : "main"} pendingLabel="Entrando…" hidden={{ inviteId: i.id }}>
              <WithoutBooks />
            </ActionForm>
          </div>
        </section>
      ))}
      {notices.friends.map((f) => (
        <section key={f.id} className="card notice">
          <h2>{f.fromName} quer ser seu amigo na estante</h2>
          <p className="hint">{f.fromEmail}. Amigos veem o que o outro leu, quer ler e tem, e podem pedir um livro emprestado. Não veem com quem está cada um.</p>
          <div className="answers">
            <ActionForm action={declineFriend} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ fromId: f.id }} />
            <ActionForm action={acceptFriend} submit="Aceitar" pendingLabel="Aceitando…" hidden={{ fromId: f.id }} />
          </div>
        </section>
      ))}
    </>
  );
}
