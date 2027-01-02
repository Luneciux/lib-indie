import Link from "next/link";
import { Retro } from "@/components/retro";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { levelOf } from "@/lib/badges";
import { getProgress, getReadDays } from "@/lib/checkins";
import { today } from "@/lib/dates";
import { pickBadges, type RetroBadge } from "@/lib/retro-slides";
import { getRetroBooks, getYearShelf, thisMonth } from "@/lib/retro-books";
import { requireUser } from "@/lib/session";

export default async function Retrospectiva() {
  const user = await requireUser("/retrospectiva");
  const month = thisMonth();
  const db = getDb();
  const [books, shelf, days, progress] = await Promise.all([
    getRetroBooks(db, user.id),
    getYearShelf(db, user.id, Number(month.slice(0, 4))),
    getReadDays(db, user.id, "2000-01-01"),
    getProgress(db, user.id),
  ]);
  const named = (all: (Omit<RetroBadge, "name"> & { name: string | null })[]) => all.map((b) => ({ ...b, name: b.name ?? "" }));
  const badges = { shown: pickBadges(named(progress.growing), named(progress.todos)), count: progress.badges.filter((b) => b.level > 0).length, level: levelOf(progress.xp).level };
  return (
    <Screen back="/listas/ja-li" title="Retrospectiva" tagline={books.length ? "Suas leituras em imagens prontas para os stories." : "Ela aparece quando você disser o que já leu."}>
      {books.length ? (
        <Retro books={books} name={user.name.trim().split(/\s+/).slice(0, 2).join(" ")} month={month} today={today()} days={days} badges={badges} unsure={shelf.filter((b) => b.unsure).length} />
      ) : (
        <Link href="/retrospectiva/livros" className="button main">
          Escolher os livros que li este ano
        </Link>
      )}
    </Screen>
  );
}
