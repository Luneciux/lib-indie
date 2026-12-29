import Link from "next/link";
import { ReadMarker } from "@/components/read-marker";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getReadShelf, toReview } from "@/lib/reading";
import { requireUser } from "@/lib/session";

/** Abre nos que já li. Nos outros filtros dá para marcar vários de uma vez, ou avaliar. */
export default async function JaLi({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const user = await requireUser(ver === "avaliar" || ver === "falta" ? `/listas/ja-li?ver=${ver}` : "/listas/ja-li");
  const books = await getReadShelf(getDb(), user.id);
  const read = books.filter((b) => b.read).length;
  // Sem nenhum lido ainda, começa pelos que dá para marcar.
  const start = ver === "avaliar" || ver === "falta" ? ver : read ? "li" : "falta";
  const waiting = toReview(books).length;
  return (
    <Screen block back="/listas" title="Já li" tagline={`${read} de ${books.length} ${books.length === 1 ? "livro" : "livros"} da estante${waiting ? `, ${waiting} para avaliar` : ""}`}>
      {books.length === 0 ? (
        <Link href="/adicionar" className="button main">
          Adicionar um livro
        </Link>
      ) : (
        <>
          {read > 0 && (
            <Link href="/retrospectiva" className="button quiet">
              Ver minha retrospectiva
            </Link>
          )}
          <p className="hint">Para marcar mais livros, toque em Não li, escolha e salve no fim. Seus amigos também veem o que você leu.</p>
          <ReadMarker key={ver} books={books.map(({ id, title, author, coverUrl, read, reviewed, reading }) => ({ id, title, author, coverUrl, read, reviewed, reading }))} start={start} />
        </>
      )}
    </Screen>
  );
}
