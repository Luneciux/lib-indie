import Link from "next/link";
import { Screen } from "@/components/screen";
import { YearPicker } from "@/components/year-picker";
import { getDb } from "@/db";
import { YEARS_BACK } from "@/lib/retro";
import { getYearShelf, thisMonth } from "@/lib/retro-books";
import { requireUser } from "@/lib/session";

/** Quais livros a pessoa leu em um ano. */
export default async function LivrosDoAno({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const now = Number(thisMonth().slice(0, 4));
  const years = Array.from({ length: YEARS_BACK + 1 }, (_, i) => now - i);
  const asked = Number((await searchParams).ano);
  const year = years.includes(asked) ? asked : now;
  const user = await requireUser(`/retrospectiva/livros?ano=${year}`);
  const books = await getYearShelf(getDb(), user.id, year);
  return (
    <Screen block back="/retrospectiva" title={`O que você leu em ${year}?`} tagline="Toque nas capas. O que ficar apagado não entra na retrospectiva deste ano.">
      {books.length ? (
        <>
          <nav className="chips wrap" aria-label="Ano">
            {years.map((y) => (
              <Link key={y} href={`/retrospectiva/livros?ano=${y}`} replace scroll={false} aria-current={y === year ? "page" : undefined}>
                {y}
              </Link>
            ))}
          </nav>
          <YearPicker key={year} year={year} books={books} />
        </>
      ) : (
        <Link href="/adicionar" className="button main">
          Adicionar um livro
        </Link>
      )}
    </Screen>
  );
}
