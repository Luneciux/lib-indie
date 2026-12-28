import Link from "next/link";
import { redirect } from "next/navigation";
import { Backdrop } from "@/components/backdrop";
import { BookRow } from "@/components/book-row";
import { Cover } from "@/components/cover";
import { InfoHunter } from "@/components/info-hunter";
import { FamilyInvites } from "@/components/family-invites";
import { ReadingRow } from "@/components/reading-row";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { booksMissingInfo, getFamily, getFamilyInvites, getMyHouse } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { tally } from "@/lib/shelf-filter";
import { getShelfItems } from "@/lib/shelf-items";

export default async function Home() {
  const user = await requireUser();
  if (!(await getMyHouse(getDb(), user.id))) redirect("/casa");
  const [{ items, lists }, family, missing, invites] = await Promise.all([
    getShelfItems(getDb(), user.id),
    getFamily(getDb(), user.id),
    booksMissingInfo(getDb(), user.id),
    getFamilyInvites(getDb(), user.id),
  ]);

  if (items.length === 0)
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

  const away = items.filter((b) => b.withWhom);
  const recent = [...items].sort((a, b) => b.addedAt - a.addedAt);
  // O mais novo no centro, os outros dos lados.
  const covers = recent.filter((b) => b.coverUrl);
  const showcase = [3, 1, 0, 2, 4].flatMap((i) => covers[i] ?? []);

  return (
    <Screen
      hero={
        <>
          <Backdrop url={covers[0]?.coverUrl ?? null} />
          {showcase.length === 5 && (
            <div className="showcase">
              {showcase.map((b) => (
                <Link key={b.id} href={`/livro/${b.id}`} aria-label={b.title}>
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                </Link>
              ))}
            </div>
          )}
        </>
      }
      title={family ? `Estante ${family.name}` : "Minha estante"}
      tagline={`${items.length} ${items.length === 1 ? "livro" : "livros"}${away.length > 0 ? `, ${away.length} fora de casa` : ""}`}
    >
      <FamilyInvites invites={invites} />
      <Link href="/buscar" className="button main">
        Ver todos os livros
      </Link>
      <InfoHunter missing={missing.length} />
      <ReadingRow books={items.map(({ id, title, author, coverUrl }) => ({ id, title, author, coverUrl }))} />
      <BookRow title="Fora de casa" href="/buscar?status=fora" books={away} />
      <BookRow title="Adicionados por último" href="/buscar?sort=recentes" books={recent} />
      {lists.map((l) => (
        <BookRow key={l.id} title={l.name} href={`/listas/${l.id}`} books={items.filter((b) => b.lists.includes(l.id))} />
      ))}
      {tally(items.map((b) => b.genre)).map(({ name }) => (
        <BookRow
          key={name}
          title={name}
          href={`/buscar?genre=${encodeURIComponent(name)}`}
          books={items.filter((b) => b.genre === name)}
        />
      ))}
    </Screen>
  );
}
