import Link from "next/link";
import { Screen } from "@/components/screen";
import { Shelf } from "@/components/shelf";
import { getDb } from "@/db";
import { isLate } from "@/lib/dates";
import { getFamily, getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Home() {
  const user = await requireUser();
  const [books, family] = await Promise.all([getShelf(getDb(), user.id), getFamily(getDb(), user.id)]);
  const away = books.filter((b) => b.loan).length;

  return (
    <Screen title={family ? `Estante ${family.name}` : "Minha estante"}>
      {books.length === 0 ? (
        <section className="start">
          <div className="bare" aria-hidden />
          <h2>Sua estante está vazia</h2>
          <p>Tire uma foto da estante de casa e o app monta a lista de livros para você conferir.</p>
          <Link href="/foto" className="button main">
            Fotografar minha estante
          </Link>
          <Link href="/adicionar" className="button quiet">
            Adicionar um livro
          </Link>
        </section>
      ) : (
        <>
          <p className="count">
            {books.length} {books.length === 1 ? "livro" : "livros"}
            {away > 0 && `, ${away} fora de casa`}
          </p>
          <Shelf
            owners={family?.members ?? []}
            items={books.map((b) => ({
              id: b.id,
              title: b.title,
              author: b.author,
              coverUrl: b.coverUrl,
              ownerId: b.ownerId,
              ownerName: b.ownerName,
              withWhom: b.loan?.borrowerName ?? null,
              late: isLate(b.loan?.dueOn ?? null),
            }))}
          />
        </>
      )}
    </Screen>
  );
}
