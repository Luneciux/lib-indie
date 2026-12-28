import Link from "next/link";
import {
  acceptFamilyInvite,
  acceptFamilyLink,
  acceptFriend,
  acceptHouseInvite,
  acceptHouseRequest,
  acceptView,
  declineFamilyInvite,
  declineFamilyLink,
  declineFriend,
  declineHouseInvite,
  declineHouseRequest,
  removeViewer,
} from "@/app/actions";
import type { getNotices } from "@/lib/library";
import { ActionForm } from "./action-form";
import { WithoutBooks } from "./without-books";

/** Convites e pedidos que a pessoa recebeu e ainda não respondeu. */
export function Notices({ notices }: { notices: Awaited<ReturnType<typeof getNotices>> }) {
  // Família amiga é decisão de quem cuida da minha.
  const mayAccept = notices.mine.filter((f) => f.role !== "membro");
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
            {h.fromEmail}. Se aceitar, essa passa a ser a sua casa e você entra nas famílias dela. Os livros continuam sendo
            de cada um. Se vocês não moram juntos, recuse: o convite da família, se houver, continua.
          </p>
          <div className="answers">
            <ActionForm action={declineHouseInvite} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ houseId: h.id }} />
            <ActionForm action={acceptHouseInvite} submit="Aceitar" pendingLabel="Entrando…" hidden={{ houseId: h.id }}>
              {notices.myHouse && (
                <label className="check">
                  <input type="checkbox" name="merge" defaultChecked={h.merge} />
                  <span>
                    É a mesma casa que {notices.myHouse.name}
                    <small>As duas viram uma só, com quem está nela. Não dá para desfazer.</small>
                  </span>
                </label>
              )}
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
            {r.merge && " As duas casas viram uma só, com quem está nelas. Não dá para desfazer."}
          </p>
          <div className="answers">
            <ActionForm action={declineHouseRequest} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ fromId: r.id }} />
            <ActionForm action={acceptHouseRequest} submit="Aceitar" pendingLabel="Aceitando…" hidden={{ fromId: r.id }} />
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
      {notices.views.map((v) => (
        <section key={v.id} className="card notice">
          <h2>
            {v.ownerName} chamou você para ver a família {v.familyName}
            {v.city && `, de ${v.city}`}
          </h2>
          <p className="hint">
            {v.ownerEmail}. Você vê os livros, as notas e o que cada um quer ler, mas não entra na família. Ela não passa a ver os
            seus livros.
          </p>
          <div className="answers">
            <ActionForm action={removeViewer} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ familyId: v.id }} />
            <ActionForm action={acceptView} submit="Aceitar" pendingLabel="Aceitando…" hidden={{ familyId: v.id }} />
          </div>
        </section>
      ))}
      {notices.links.map((l) => (
        <section key={l.id} className="card notice">
          <h2>
            A família {l.familyName}
            {l.city && `, de ${l.city},`} quer ser amiga da sua
          </h2>
          <p className="hint">
            Pedido de {l.fromName}, {l.fromEmail}. Famílias amigas veem os livros e as avaliações uma da outra, com os áudios. Não
            veem casas, endereços nem com quem está cada livro.
          </p>
          {mayAccept.length === 0 && notices.mine.length > 0 ? (
            <p>Só o dono ou um admin da sua família pode aceitar. Peça para ele, ou recuse.</p>
          ) : mayAccept.length === 0 ? (
            <Link href="/familia" className="button main">
              Criar a minha família para aceitar
            </Link>
          ) : (
            <ActionForm action={acceptFamilyLink} submit="Aceitar" pendingLabel="Aceitando…" hidden={{ familyId: l.id }}>
              <label>
                Aceitar com a família
                <select name="withId">
                  {mayAccept.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            </ActionForm>
          )}
          <ActionForm action={declineFamilyLink} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ familyId: l.id }} />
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
