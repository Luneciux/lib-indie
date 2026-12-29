import Link from "next/link";
import { deleteCheckin } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { BadgeGrid } from "@/components/badge-grid";
import { ChallengeForm } from "@/components/challenge-form";
import { ChallengeInvites } from "@/components/challenge-invites";
import { GoalPicker } from "@/components/goal-picker";
import { Medal } from "@/components/medal";
import { Cover } from "@/components/cover";
import { MonthRanking } from "@/components/month-ranking";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { YearSquares } from "@/components/year-squares";
import { StreakCard } from "@/components/streak-card";
import { getDb } from "@/db";
import { badgesOf, levelOf } from "@/lib/badges";
import { getChallengeInvites, getChallenges, getCircle, getFeed, getMonthRanking, getReadDays, getStats, getWeek, METRICS } from "@/lib/checkins";
import { addDays, formatDay, formatMonth, today } from "@/lib/dates";
import { getGoals } from "@/lib/goals";
import { rank } from "@/lib/ranking";
import { rulesOf, unitOf } from "@/lib/rules";
import { getReadShelf, readingOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

const when = (day: string) => (day === today() ? "hoje" : day === addDays(today(), -1) ? "ontem" : `em ${new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" })}`);

/** Leitura em grupo: check-in, ranking, disputas e badges. */
export default async function Leitura() {
  const user = await requireUser("/leitura");
  const db = getDb();
  const [week, shelf, ranking, challenges, invites, feed, stats, circle, goals, days] = await Promise.all([
    getWeek(db, user.id),
    getReadShelf(db, user.id),
    getMonthRanking(db, user.id),
    getChallenges(db, user.id),
    getChallengeInvites(db, user.id),
    getFeed(db, user.id),
    getStats(db, user.id),
    getCircle(db, user.id),
    getGoals(db, user.id),
    getReadDays(db, user.id, addDays(today(), -370)),
  ]);
  const level = levelOf(stats.points);
  const badges = badgesOf(stats);
  const won = badges.reduce((n, b) => n + b.level, 0);
  const total = badges.reduce((n, b) => n + b.tiers.length, 0);

  return (
    <Screen block back="/" title="Leitura em grupo" tagline="Leia, marque o dia e veja quem está no ritmo">
      <ChallengeInvites invites={invites} />
      <StreakCard me={user.id} week={week} books={readingOf(shelf).map(({ readingId, title }) => ({ id: readingId!, title }))} goals={goals} />
      <section className="card level">
        <p className="big-score">{level.level}</p>
        <div>
          <b>Nível {level.level}</b>
          <progress max={level.to - level.from} value={stats.points - level.from} aria-label="Caminho até o próximo nível" />
          <small>
            {stats.points.toLocaleString("pt-BR")} pontos. Faltam {(level.to - stats.points).toLocaleString("pt-BR")} para o nível {level.level + 1}
          </small>
        </div>
        <Sheet title="Escolha o livro" trigger="Nova meta de leitura" triggerClass="button quiet">
          <GoalPicker books={shelf.filter((b) => !goals.some((g) => g.bookId === b.readingId)).sort((a, b) => Number(b.reading) - Number(a.reading)).map((b) => ({ id: b.readingId ?? b.id, title: b.title, author: b.author, coverUrl: b.coverUrl, reading: b.reading }))} />
        </Sheet>
      </section>

      <YearSquares today={today()} days={days} />

      <section className="card">
        <h2>Ranking de {formatMonth(new Date())}</h2>
        <MonthRanking me={user.id} scores={ranking} metrics={METRICS} />
        {circle.length === 1 && (
          <p className="hint">
            Por enquanto só tem você. <Link href="/familia">Chame a família</Link> ou <Link href="/amigos">adicione um amigo</Link>.
          </p>
        )}
      </section>

      <section className="group" id="disputas">
        <h2>Disputas</h2>
        {challenges.length === 0 && <p className="hint">Crie um grupo, defina as regras e chame a família e os amigos.</p>}
        {challenges.length > 0 && (
          <ul className="challenges">
            {challenges.map((c) => {
              const mine = rank(c.scores, "pontos").find((s) => s.id === user.id);
              const unit = unitOf(rulesOf(c));
              const now = today();
              return (
                <li key={c.id}>
                  <Link href={`/leitura/desafio/${c.id}`} className="card">
                    <span>
                      <b>{c.name}</b>
                      <small>{c.endsOn < now ? `Terminou em ${formatDay(c.endsOn)}` : c.startsOn > now ? `Começa em ${formatDay(c.startsOn)}` : `Até ${formatDay(c.endsOn)}`}</small>
                    </span>
                    {mine && mine.points > 0 && (
                      <span className="pill">
                        {mine.place}º, {mine.points.toLocaleString("pt-BR")} {mine.points === 1 ? unit.one : unit.many}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Sheet title="Nova disputa" trigger="Criar disputa" triggerClass="button quiet">
          <ChallengeForm people={circle.filter((p) => p.id !== user.id)} />
        </Sheet>
      </section>

      <section className="group" id="badges">
        <h2>
          Badges, {won} de {total}
        </h2>
        <BadgeGrid badges={badges} />
      </section>

      {feed.length > 0 && (
        <section className="card">
          <h2>Últimos check-ins</h2>
          <ul className="feed">
            {feed.map((c) => {
              const amounts = [c.minutes > 0 && `${c.minutes} min`, c.chapters > 0 && `${c.chapters} ${c.chapters === 1 ? "capítulo" : "capítulos"}`, c.goalMet && "meta batida", c.pages > 0 && `${c.pages} ${c.pages === 1 ? "página" : "páginas"}`, c.blocks > 0 && `${c.blocks} ${c.blocks === 1 ? "bloco" : "blocos"} de foco`].filter(Boolean);
              return (
                <li key={c.id}>
                  <Avatar name={c.name} image={c.image} />
                  <span>
                    <span>
                      <b>{c.isMine ? "Você" : c.name}</b> leu {when(c.day)}
                    </span>
                    {c.book && (c.book.href ? <Link href={c.book.href}>{c.book.title}</Link> : <span>{c.book.title}</span>)}
                    {amounts.length > 0 && <small>{amounts.join(", ")}</small>}
                    {c.note && <q>{c.note}</q>}
                    {c.won.map((b) => (
                      <span key={b.key} className="won-now">
                        <Medal icon={b.icon} tone={b.tone} />
                        Ganhou a badge {b.name}
                      </span>
                    ))}
                  </span>
                  {c.book && <Cover title={c.book.title} author={c.book.author} url={c.book.coverUrl} />}
                  {c.isMine && (
                    <Sheet title="Seu check-in" trigger={<Dots />} triggerLabel="Opções do check-in">
                      <p>Apagar tira os minutos, as páginas e, se for o único do dia, o dia da sua sequência.</p>
                      <ActionForm action={deleteCheckin} submit="Apagar check-in" pendingLabel="Apagando…" tone="danger" hidden={{ id: c.id }} />
                    </Sheet>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </Screen>
  );
}
