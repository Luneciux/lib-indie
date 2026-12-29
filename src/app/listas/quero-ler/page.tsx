import Link from "next/link";
import { Screen } from "@/components/screen";
import { WishTile } from "@/components/wish-tile";
import { getDb } from "@/db";
import { requireUser } from "@/lib/session";
import { getWishList } from "@/lib/wishes";

/** Tudo o que salvei no marcador, esteja o livro na estante ou não. */
export default async function QueroLer() {
  const user = await requireUser("/listas/quero-ler");
  const books = await getWishList(getDb(), user.id);
  return (
    <Screen block back="/listas" title="Quero ler" tagline={`${books.length} ${books.length === 1 ? "livro salvo" : "livros salvos"}`}>
      {books.length === 0 ? (
        <>
          <p className="empty">Toque no marcador de qualquer livro, seu, de um amigo ou das sugestões, e ele aparece aqui.</p>
          <Link href="/buscar" className="button main">
            Procurar um livro
          </Link>
        </>
      ) : (
        <>
          <ul className="shelf">
            {books.map((b) => (
              <li key={b.key}>
                <WishTile book={b} />
              </li>
            ))}
          </ul>
          <p className="hint">Para tirar um livro, abra ele e toque no marcador de novo. Quem é da sua família ou seu amigo no app também vê esta lista.</p>
        </>
      )}
    </Screen>
  );
}
