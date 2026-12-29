import Link from "next/link";
import { Retro } from "@/components/retro";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getRetroBooks, getYearShelf, thisMonth } from "@/lib/retro-books";
import { requireUser } from "@/lib/session";

export default async function Retrospectiva() {
  const user = await requireUser("/retrospectiva");
  const month = thisMonth();
  const [books, shelf] = await Promise.all([getRetroBooks(getDb(), user.id), getYearShelf(getDb(), user.id, Number(month.slice(0, 4)))]);
  return (
    <Screen back="/listas/ja-li" title="Retrospectiva" tagline={books.length ? "Suas leituras em imagens prontas para os stories." : "Ela aparece quando você disser o que já leu."}>
      {books.length ? (
        <Retro books={books} name={user.name.trim().split(/\s+/).slice(0, 2).join(" ")} month={month} unsure={shelf.filter((b) => b.unsure).length} />
      ) : (
        <Link href="/retrospectiva/livros" className="button main">
          Escolher os livros que li este ano
        </Link>
      )}
    </Screen>
  );
}
