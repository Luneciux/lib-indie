import Link from "next/link";
import { Screen } from "@/components/screen";
import { YearBadges, YearProgress } from "@/components/year-badges";
import { getDb } from "@/db";
import { today } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { FIRST_YEAR, yearOn } from "@/lib/year-badges";
import { getYearBadges } from "@/lib/year-marks";

/** As 50 badges do ano, que recomeçam em janeiro. As dos anos passados continuam guardadas. */
export default async function BadgesDoAno({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const user = await requireUser("/perfil/ano");
  const current = yearOn(today());
  const years = Array.from({ length: current - FIRST_YEAR + 1 }, (_, i) => current - i);
  const asked = Number((await searchParams).ano);
  const year = years.includes(asked) ? asked : current;
  const all = await getYearBadges(getDb(), user.id, { year, mine: true });
  return (
    <Screen block back="/perfil" title={`Badges de ${year}`} tagline="Cinquenta coisas para ir fazendo no ano">
      {years.length > 1 && (
        <div className="chips wrap">
          {years.map((y) => (
            <Link key={y} href={`/perfil/ano?ano=${y}`} replace aria-current={y === year ? "page" : undefined}>
              {y}
            </Link>
          ))}
        </div>
      )}
      <section className="card year-progress">
        <YearProgress of={all} />
        <p className="hint">{all.started ? "Umas o app marca sozinho. Nas outras, toque e diga que fez." : `Vale a partir de 1º de janeiro de ${year}. Vá escolhendo por onde começar.`}</p>
      </section>
      <YearBadges badges={all.badges} open={all.started && year === current} />
    </Screen>
  );
}
