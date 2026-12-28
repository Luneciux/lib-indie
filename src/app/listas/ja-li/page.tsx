import Link from "next/link";
import { ReadMarker } from "@/components/read-marker";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getReadShelf, toReview } from "@/lib/reading";
import { requireUser } from "@/lib/session";

/** Os livros da estante, para marcar de uma vez os que já li. */
export default async function JaLi({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const user = await requireUser(ver === "avaliar" ? "/listas/ja-li?ver=avaliar" : "/listas/ja-li");
  const books = await getReadShelf(getDb(), user.id);
  const read = books.filter((b) => b.read).length;
  const waiting = toReview(books).length;
  return (
    <Screen block back="/listas" title="Já li" tagline={`${read} de ${books.length} ${books.length === 1 ? "livro" : "livros"} da estante${waiting ? `, ${waiting} para avaliar` : ""}`}>
      {books.length === 0 ? (
        <Link href="/adicionar" className="button main">
          Adicionar um livro
        </Link>
      ) : (
        <>
          <p className="hint">Toque nos livros que você já leu e salve no fim. Seus amigos também veem o que você leu.</p>
          <ReadMarker key={ver} books={books.map(({ id, title, author, coverUrl, read, reviewed, reading }) => ({ id, title, author, coverUrl, read, reviewed, reading }))} start={ver === "avaliar" ? "avaliar" : "todos"} />
        </>
      )}
    </Screen>
  );
}
