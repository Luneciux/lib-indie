import Link from "next/link";
import { CoverHunter } from "@/components/cover-hunter";
import { Screen } from "@/components/screen";
import { Shelf } from "@/components/shelf";
import { getDb } from "@/db";
import { isLate } from "@/lib/dates";
import { booksMissingCover, getFamily, getShelf } from "@/lib/library";
import { getLists } from "@/lib/lists";
import { requireUser } from "@/lib/session";

export default async function Home() {
  const user = await requireUser();
  const [books, family, lists, missing] = await Promise.all([
    getShelf(getDb(), user.id),
    getFamily(getDb(), user.id),
    getLists(getDb(), user.id),
    booksMissingCover(getDb(), user.id),
  ]);
  const away = books.filter((b) => b.loan).length;
  const title = family ? `Estante ${family.name}` : "Minha estante";

  if (books.length === 0)
    return (
      <Screen title="Sua estante está vazia" tagline="Tire uma foto dela, peça a lista para a IA que você já usa e cole aqui.">
        <Link href="/foto" className="button main">
          Importar por foto
        </Link>
        <Link href="/adicionar" className="button quiet">
          Adicionar um livro
        </Link>
      </Screen>
    );

  return (
    <Screen
      title={title}
      tagline={`${books.length} ${books.length === 1 ? "livro" : "livros"}${away > 0 ? `, ${away} fora de casa` : ""}`}
    >
      <CoverHunter missing={missing.length} />
      <Shelf
        owners={family?.members ?? []}
        houses={family?.houses ?? []}
        lists={lists.map(({ id, name }) => ({ id, name }))}
        items={books.map((b) => ({
          id: b.id,
          title: b.title,
          author: b.author,
          coverUrl: b.coverUrl,
          ownerId: b.ownerId,
          houseId: family?.members.find((m) => m.id === b.ownerId)?.houseId ?? null,
          addedAt: b.createdAt.getTime(),
          withWhom: b.loan?.borrowerName ?? null,
          late: isLate(b.loan?.dueOn ?? null),
          lists: lists.filter((l) => l.books.some((x) => x.id === b.id)).map((l) => l.id),
        }))}
      />
    </Screen>
  );
}
