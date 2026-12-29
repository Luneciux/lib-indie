import { acceptChallenge, declineChallenge } from "@/app/actions";
import { METRICS, type getChallengeInvites } from "@/lib/checkins";
import { formatDay } from "@/lib/dates";
import { ActionForm } from "./action-form";

/** Desafios de leitura para os quais me chamaram. */
export function ChallengeInvites({ invites }: { invites: Awaited<ReturnType<typeof getChallengeInvites>> }) {
  return invites.map((c) => (
    <section key={c.id} className="card notice">
      <h2>
        {c.fromName} chamou você para o desafio {c.name}
      </h2>
      <p className="hint">
        De {formatDay(c.startsOn)} até {formatDay(c.endsOn)}. {METRICS.find((m) => m.id === c.metric)!.about}. Quem participa vê o seu nome, as suas badges e os seus números de leitura nesse período.
      </p>
      <div className="answers">
        <ActionForm action={declineChallenge} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ challengeId: c.id }} />
        <ActionForm action={acceptChallenge} submit="Participar" pendingLabel="Entrando…" hidden={{ challengeId: c.id }} />
      </div>
    </section>
  ));
}
