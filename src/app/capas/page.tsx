import Link from "next/link";
import { CoverRun } from "@/components/cover-run";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";

/** Resolve em sequência os meus livros que ficaram sem capa. */
export default async function Capas() {
  const user = await requireUser("/capas");
  const books = (await getShelf(getDb(), user.id)).filter((b) => b.ownerId === user.id && !b.coverUrl);
  return (
    <Screen block back="/" title="Livros sem capa" tagline="Toque na capa certa, leia o código de barras ou tire uma foto">
      {books.length ? (
        <CoverRun books={books.map(({ id, title, author }) => ({ id, title, author }))} />
      ) : (
        <Link href="/" className="button main">
          Todos têm capa. Ver a estante
        </Link>
      )}
    </Screen>
  );
}
