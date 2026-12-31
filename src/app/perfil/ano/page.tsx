import Link from "next/link";
import { BadgeGrid, BadgesToWin } from "@/components/badge-grid";
import { Screen } from "@/components/screen";
import { YearBadges, YearProgress } from "@/components/year-badges";
import { getDb } from "@/db";
import { formatShortDay, today } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { APP_YEAR, byDay, yearOn } from "@/lib/year-badges";
import { getBadges } from "@/lib/year-marks";

/** Todas as badges, um ano por vez: as que crescem com a leitura e as que se faz uma vez no ano. */
export default async function Badges({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const user = await requireUser("/perfil/ano");
  const now = today();
  const current = Number(now.slice(0, 4));
  const last = yearOn(now);
  const years = Array.from({ length: last - APP_YEAR + 1 }, (_, i) => last - i);
  const { ano } = await searchParams;
  const ever = ano === "sempre";
  const year = ever ? undefined : years.includes(Number(ano)) ? Number(ano) : current;
  const { goals, grown, toWin, won } = await getBadges(getDb(), user.id, { year, mine: true });
  const coming = year !== undefined && year > current;
  const next = goals && year === current ? goals.badges.filter((b) => b.day && b.day >= now && !b.done).sort(byDay)[0] : undefined;
  return (
    <Screen block back="/perfil" title={ever ? "Badges de sempre" : `Badges de ${year}`} tagline={ever ? "Tudo o que você já juntou lendo" : "Cada ano tem a sua coleção"}>
      <div className="chips wrap">
        {years.map((y) => (
          <Link key={y} href={`/perfil/ano?ano=${y}`} replace aria-current={y === year ? "page" : undefined}>
            {y}
          </Link>
        ))}
        <Link href="/perfil/ano?ano=sempre" replace aria-current={ever ? "page" : undefined}>
          De sempre
        </Link>
      </div>

      {!coming && (
        <section className="group">
          <h2>{won - (goals?.done ?? 0) > 0 ? `Crescem com a leitura, ${won - (goals?.done ?? 0)}` : "Crescem com a leitura"}</h2>
          <p className="hint">{ever ? "Os níveis somam todos os anos." : `Os níveis contam só o que você leu em ${year}.`}</p>
          {grown.length > 0 && <BadgeGrid badges={grown} />}
          <BadgesToWin badges={toWin} />
        </section>
      )}

      {goals && (
        <>
          <section className="card year-progress">
            <h2>Para fazer em {year}</h2>
            <YearProgress of={goals} />
            <p className="hint">
              {coming ? `Vale a partir de 1º de janeiro de ${year}. Vá escolhendo por onde começar.` : year === current ? "Umas o app marca sozinho. Nas outras, toque e diga que fez." : "Este ano já fechou."}
              {next && ` Próxima data, ${formatShortDay(next.day!)}: ${next.name}.`}
            </p>
          </section>
          <YearBadges badges={goals.badges} open={year === current} />
        </>
      )}
    </Screen>
  );
}
