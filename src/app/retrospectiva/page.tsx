import Link from "next/link";
import { Retro } from "@/components/retro";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getRetroBooks, thisMonth } from "@/lib/retro-books";
import { requireUser } from "@/lib/session";

export default async function Retrospectiva() {
  const user = await requireUser("/retrospectiva");
  const books = await getRetroBooks(getDb(), user.id);
  return (
    <Screen back="/listas/ja-li" title="Retrospectiva" tagline={books.length ? "Suas leituras em imagens prontas para os stories." : "Ela aparece quando você marcar o primeiro livro como lido."}>
      {books.length ? (
        <Retro books={books} name={user.name.trim().split(/\s+/).slice(0, 2).join(" ")} month={thisMonth()} />
      ) : (
        <Link href="/listas/ja-li?ver=falta" className="button main">
          Marcar o que já li
        </Link>
      )}
    </Screen>
  );
}
