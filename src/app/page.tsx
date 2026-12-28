import Link from "next/link";
import { redirect } from "next/navigation";
import { Cover } from "@/components/cover";
import { CoverHunter } from "@/components/cover-hunter";
import { FamilyInvites } from "@/components/family-invites";
import { Screen } from "@/components/screen";
import { Shelf } from "@/components/shelf";
import { getDb } from "@/db";
import { isLate } from "@/lib/dates";
import { booksMissingCover, getFamily, getFamilyInvites, getMyHouse, getShelf } from "@/lib/library";
import { getLists } from "@/lib/lists";
import { requireUser } from "@/lib/session";

export default async function Home() {
  const user = await requireUser();
  if (!(await getMyHouse(getDb(), user.id))) redirect("/casa");
  const [books, family, lists, missing, invites] = await Promise.all([
    getShelf(getDb(), user.id),
    getFamily(getDb(), user.id),
    getLists(getDb(), user.id),
    booksMissingCover(getDb(), user.id),
    getFamilyInvites(getDb(), user.id),
  ]);
  const away = books.filter((b) => b.loan).length;
  const title = family ? `Estante ${family.name}` : "Minha estante";

  if (books.length === 0)
    return (
      <Screen title="Sua estante está vazia" tagline="Tire uma foto dela, peça a lista para a IA que você já usa e cole aqui.">
        <FamilyInvites invites={invites} />
        <Link href="/foto" className="button main">
          Importar por foto
        </Link>
        <Link href="/adicionar" className="button quiet">
          Adicionar um livro
        </Link>
      </Screen>
    );

  // O mais novo no centro, os outros dos lados.
  const recent = books.filter((b) => b.coverUrl).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const showcase = [3, 1, 0, 2, 4].flatMap((i) => recent[i] ?? []);

  return (
    <Screen
      hero={
        showcase.length === 5 && (
          <div className="showcase">
            {showcase.map((b) => (
              <Link key={b.id} href={`/livro/${b.id}`} aria-label={b.title}>
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
              </Link>
            ))}
          </div>
        )
      }
      title={title}
      tagline={`${books.length} ${books.length === 1 ? "livro" : "livros"}${away > 0 ? `, ${away} fora de casa` : ""}`}
    >
      <FamilyInvites invites={invites} />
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
