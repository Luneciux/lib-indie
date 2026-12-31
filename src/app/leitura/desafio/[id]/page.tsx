import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteChallenge, leaveChallenge } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ChallengeForm } from "@/components/challenge-form";
import { ChallengeLog } from "@/components/challenge-log";
import { Cover } from "@/components/cover";
import { Ranking } from "@/components/ranking";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { finishedIn, getChallenge, getChallengeLog, getCircle, withBadges } from "@/lib/checkins";
import { formatDay, today } from "@/lib/dates";
import { rank } from "@/lib/ranking";
import { detailOf, RULES, rulesOf, unitOf } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

const names = (all: string[]) => new Intl.ListFormat("pt-BR").format(all);

export default async function Desafio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/leitura/desafio/${id}`);
  const found = await getChallenge(getDb(), user.id, id);
  if (!found) notFound();
  const rules = rulesOf(found);
  const unit = unitOf(rules);
  const finished = rules.quiz ? await finishedIn(getDb(), user.id, found.startsOn, found.endsOn) : [];
  const [scores, log, bible] = await Promise.all([withBadges(getDb(), found.scores), getChallengeLog(getDb(), user.id, found), showsBible(getDb(), user.id)]);
  const mine = found.ownerId === user.id;
  const circle = mine ? await getCircle(getDb(), user.id) : [];
  const inside = new Set([...found.scores, ...found.waiting].map((p) => p.id));
  const now = today();
  const left = Math.round((Date.parse(found.endsOn) - Date.parse(now)) / 86_400_000);
  const over = left < 0;
  const winners = rank(found.scores, "pontos").filter((s) => s.place === 1 && s.points > 0);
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
          triggerLabel="Opções da disputa"
          items={
            mine
              ? [
                  { label: "Editar e chamar gente", panel: <ChallengeForm bible={bible} current={{ ...found, rules }} people={circle.filter((p) => !inside.has(p.id))} /> },
                  {
                    label: "Apagar disputa",
                    danger: true,
                    panel: (
                      <>
                        <p>A disputa some para todos. Os check-ins de cada um continuam.</p>
                        <ActionForm action={deleteChallenge} submit="Apagar disputa" pendingLabel="Apagando…" tone="danger" hidden={{ challengeId: found.id }} />
                      </>
                    ),
                  },
                ]
              : [{ label: "Sair da disputa", danger: true, panel: <ActionForm action={leaveChallenge} submit="Sair da disputa" pendingLabel="Saindo…" tone="danger" hidden={{ challengeId: found.id }} /> }]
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
        <h2>Placar</h2>
        <Ranking me={user.id} scores={scores.map((s) => ({ ...s, detail: detailOf(rules, s) }))} metric="pontos" one={unit.one} many={unit.many} />
        {found.waiting.length > 0 && <p className="hint">Falta responder: {names(found.waiting.map((w) => w.name))}.</p>}
      </section>
      <ChallengeLog me={user.id} people={found.scores.map(({ id, name }) => ({ id, name }))} rows={log} one={unit.one} many={unit.many} />
      <section className="card">
        <h2>Regras</h2>
        <ul className="rules">
          {RULES.filter((r) => rules[r.id]).map((r) => (
            <li key={r.id}>
              <span>
                <b>{r.label}</b>
                {r.about && <small>{r.about}</small>}
                {r.id === "biblia" && bible && !over && found.startsOn <= now && (
                  <Link href="/biblia" className="link">
                    Marcar capítulos
                  </Link>
                )}
              </span>
              <span className="pill">
                {rules[r.id]!.toLocaleString("pt-BR")} {rules[r.id] === 1 ? "ponto" : "pontos"}
              </span>
            </li>
          ))}
        </ul>
        <p className="hint">
          De {formatDay(found.startsOn)} até {formatDay(found.endsOn)}.
        </p>
      </section>
      {rules.quiz && (
        <section className="card">
          <h2>Quiz dos seus livros</h2>
          {finished.length === 0 ? (
            <p className="hint">Quando você terminar um livro dentro do período, o quiz dele aparece aqui.</p>
          ) : (
            <ul className="rows">
              {finished.map((b) => (
                <li key={b.id}>
                  <Link href={`/leitura/quiz/${b.id}`} className="row">
                    <Cover title={b.title} author={b.author} url={b.coverUrl} />
                    <span>
                      <b>{b.title}</b>
                      <small>{b.author}</small>
                    </span>
                    <span className="pill">Quiz</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </Screen>
  );
}
