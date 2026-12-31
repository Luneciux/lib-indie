import Link from "next/link";
import { BadgeGrid, BadgesToWin } from "@/components/badge-grid";
import { ChallengeForm } from "@/components/challenge-form";
import { ChallengeInvites } from "@/components/challenge-invites";
import { Feed } from "@/components/feed";
import { GoalPicker } from "@/components/goal-picker";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { YearSquares } from "@/components/year-squares";
import { StreakCard } from "@/components/streak-card";
import { getDb } from "@/db";
import { badgesOf, levelOf } from "@/lib/badges";
import { getChallengeInvites, getChallenges, getCircle, getFeed, getReadDays, getStats, getWeek } from "@/lib/checkins";
import { addDays, formatDay, today } from "@/lib/dates";
import { getGoals } from "@/lib/goals";
import { rank } from "@/lib/ranking";
import { rulesOf, unitOf } from "@/lib/rules";
import { getReadShelf, readingOf } from "@/lib/reading";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

const dayName = (day: string) => (day === today() ? "Hoje" : day === addDays(today(), -1) ? "Ontem" : new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }));

/** Leitura em grupo: check-in, disputas e badges. */
export default async function Leitura() {
  const user = await requireUser("/leitura");
  const db = getDb();
  const [week, shelf, challenges, invites, feed, stats, circle, goals, days, bible] = await Promise.all([
    getWeek(db, user.id),
    getReadShelf(db, user.id),
    getChallenges(db, user.id),
    getChallengeInvites(db, user.id),
    getFeed(db, user.id),
    getStats(db, user.id),
    getCircle(db, user.id),
    getGoals(db, user.id),
    getReadDays(db, user.id, addDays(today(), -370)),
    showsBible(db, user.id),
  ]);
  const level = levelOf(stats.points);
  const badges = badgesOf(stats);
  const won = badges.reduce((n, b) => n + b.level, 0);
  const total = badges.reduce((n, b) => n + b.tiers.length, 0);

  return (
    <Screen block back="/" title="Leitura em grupo" tagline="Leia, marque o dia e mantenha a sequência">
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

      <section className="group" id="disputas">
        <h2>Disputas</h2>
        {challenges.length === 0 && <p className="hint">Crie um grupo, defina as regras e chame a família e os amigos. {circle.length === 1 && <>Por enquanto só tem você: <Link href="/familia">chame a família</Link> ou <Link href="/amigos">adicione um amigo</Link>.</>}</p>}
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
          <ChallengeForm bible={bible} people={circle.filter((p) => p.id !== user.id)} />
        </Sheet>
      </section>

      <section className="group" id="badges">
        <h2>
          Badges, {won} de {total}
        </h2>
        <BadgeGrid badges={badges.filter((b) => b.now > 0)} />
        <BadgesToWin badges={badges.filter((b) => b.now === 0)} />
      </section>

      {feed.length > 0 && <Feed items={feed} dayName={dayName} />}
    </Screen>
  );
}
