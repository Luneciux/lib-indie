import Link from "next/link";
import { CoverBatch } from "@/components/cover-batch";
import { CoverRun } from "@/components/cover-run";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getHomeBooks } from "@/lib/copies";
import { requireUser } from "@/lib/session";

/** Resolve em sequência os livros da casa que ficaram sem capa. */
export default async function Capas() {
  const user = await requireUser("/capas");
  const home = await getHomeBooks(getDb(), user.id);
  const books = home.filter((b) => !b.coverUrl).map(({ id, title, author }) => ({ id, title, author }));
  return (
    <Screen block back="/" title="Livros sem capa" tagline="Toque na capa certa, cole uma do Google ou tire uma foto">
      <CoverBatch books={books} />
      {books.length ? (
        <CoverRun books={books} />
      ) : (
        <Link href="/" className="button main">
          Todos têm capa. Ver a estante
        </Link>
      )}
    </Screen>
  );
}
