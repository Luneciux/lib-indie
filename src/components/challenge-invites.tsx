import { acceptChallenge, declineChallenge } from "@/app/actions";
import type { getChallengeInvites } from "@/lib/checkins";
import { formatDay } from "@/lib/dates";
import { rulesOf, rulesText } from "@/lib/rules";
import { ActionForm } from "./action-form";

/** Disputas de leitura para as quais me chamaram. */
export function ChallengeInvites({ invites }: { invites: Awaited<ReturnType<typeof getChallengeInvites>> }) {
  return invites.map((c) => (
    <section key={c.id} className="card notice">
      <h2>
        {c.fromName} chamou você para a disputa {c.name}
      </h2>
      <p className="hint">
        De {formatDay(c.startsOn)} até {formatDay(c.endsOn)}. {rulesText(rulesOf(c))}. Quem participa vê o seu nome, as suas badges e os seus números de leitura nesse período.
      </p>
      <div className="answers">
        <ActionForm action={declineChallenge} submit="Recusar" pendingLabel="Recusando…" tone="quiet" hidden={{ challengeId: c.id }} />
        <ActionForm action={acceptChallenge} submit="Participar" pendingLabel="Entrando…" hidden={{ challengeId: c.id }} />
      </div>
    </section>
  ));
}
