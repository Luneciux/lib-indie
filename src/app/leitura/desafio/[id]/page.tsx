import { notFound } from "next/navigation";
import { deleteChallenge, leaveChallenge } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ChallengeForm } from "@/components/challenge-form";
import { Ranking } from "@/components/ranking";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getChallenge, getCircle, METRICS, withBadges } from "@/lib/checkins";
import { formatDay, today } from "@/lib/dates";
import { rank } from "@/lib/ranking";
import { requireUser } from "@/lib/session";

const names = (all: string[]) => new Intl.ListFormat("pt-BR").format(all);

export default async function Desafio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/leitura/desafio/${id}`);
  const found = await getChallenge(getDb(), user.id, id);
  if (!found) notFound();
  const metric = METRICS.find((m) => m.id === found.metric)!;
  const scores = await withBadges(getDb(), found.scores);
  const mine = found.ownerId === user.id;
  const circle = mine ? await getCircle(getDb(), user.id) : [];
  const inside = new Set([...found.scores, ...found.waiting].map((p) => p.id));
  const now = today();
  const left = Math.round((Date.parse(found.endsOn) - Date.parse(now)) / 86_400_000);
  const over = left < 0;
  const winners = rank(found.scores, found.metric).filter((s) => s.place === 1 && s.points > 0);
  return (
    <Screen
      block
      back="/leitura"
      title={found.name}
      tagline={
        over
          ? `Terminou em ${formatDay(found.endsOn)}`
          : found.startsOn > now
            ? `Começa em ${formatDay(found.startsOn)}`
            : left === 0
              ? "Último dia"
              : `${left === 1 ? "Falta 1 dia" : `Faltam ${left} dias`}, até ${formatDay(found.endsOn)}`
      }
      menu={
        <Sheet
          title={found.name}
          trigger={<Dots />}
          triggerLabel="Opções do desafio"
          items={
            mine
              ? [
                  { label: "Editar e chamar gente", panel: <ChallengeForm current={found} people={circle.filter((p) => !inside.has(p.id))} /> },
                  {
                    label: "Apagar desafio",
                    danger: true,
                    panel: (
                      <>
                        <p>O desafio some para todos. Os check-ins de cada um continuam.</p>
                        <ActionForm action={deleteChallenge} submit="Apagar desafio" pendingLabel="Apagando…" tone="danger" hidden={{ challengeId: found.id }} />
                      </>
                    ),
                  },
                ]
              : [{ label: "Sair do desafio", danger: true, panel: <ActionForm action={leaveChallenge} submit="Sair do desafio" pendingLabel="Saindo…" tone="danger" hidden={{ challengeId: found.id }} /> }]
          }
        />
      }
    >
      {over && winners.length > 0 && (
        <section className="card winner">
          <h2>{winners.length === 1 ? (winners[0]!.id === user.id ? "Você venceu" : `${winners[0]!.name} venceu`) : `Empate entre ${names(winners.map((w) => (w.id === user.id ? "você" : w.name)))}`}</h2>
        </section>
      )}
      <section className="card">
        <h2>{metric.label}</h2>
        <Ranking me={user.id} scores={scores} metric={found.metric} one={metric.one} many={metric.many} />
        <p className="hint">{metric.about}.</p>
        {found.waiting.length > 0 && <p className="hint">Falta responder: {names(found.waiting.map((w) => w.name))}.</p>}
      </section>
    </Screen>
  );
}
