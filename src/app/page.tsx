import Link from "next/link";
import { redirect } from "next/navigation";
import { BookRow } from "@/components/book-row";
import { Cover } from "@/components/cover";
import { InfoHunter } from "@/components/info-hunter";
import { InstallCard } from "@/components/install-app";
import { Notices } from "@/components/notices";
import { Landing } from "@/components/landing";
import { ReadingNow } from "@/components/reading-now";
import { ReadingRow } from "@/components/reading-row";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { booksMissingInfo, getMyHouse, getNotices } from "@/lib/library";
import { Recommended } from "@/components/recommended";
import { friendsOfMine } from "@/lib/family-links";
import { recommendations } from "@/lib/recommendations";
import { getReadingNow } from "@/lib/reading";
import { currentUser } from "@/lib/session";
import { groupCopies, tally } from "@/lib/shelf-filter";
import { getShelfItems } from "@/lib/shelf-items";

export default async function Home() {
  const user = await currentUser();
  if (!user) return <Landing />;
  if (!(await getMyHouse(getDb(), user.id))) redirect("/casa");
  const [{ items, lists, families }, missing, notices, readers, friends] = await Promise.all([
    getShelfItems(getDb(), user.id),
    booksMissingInfo(getDb(), user.id),
    getNotices(getDb(), user.id),
    getReadingNow(getDb(), user.id),
    friendsOfMine(getDb(), user.id),
  ]);
  const recommended = friends.length ? await recommendations(getDb(), user.id, friends) : [];

  if (items.length === 0)
    return (
      <Screen block title="Sua estante está vazia" tagline="Tire uma foto dela, peça a lista para a IA que você já usa e cole aqui.">
        <Notices notices={notices} />
        <InstallCard />
        <Link href="/foto" className="button main">
          Importar por foto
        </Link>
        <Link href="/adicionar" className="button quiet">
          Adicionar um livro
        </Link>
      </Screen>
    );

  const works = groupCopies(items).length;
  const away = items.filter((b) => b.withWhom);
  const recent = [...items].sort((a, b) => b.addedAt - a.addedAt);
  // O mais novo no centro, os outros dos lados.
  const covers = recent.filter((b) => b.coverUrl);
  const showcase = [3, 1, 0, 2, 4].flatMap((i) => covers[i] ?? []);

  return (
    <Screen
      block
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
      title={families.length === 1 ? `Estante ${families[0]!.name}` : "Minha estante"}
      tagline={`${works} ${works === 1 ? "livro" : "livros"}${away.length > 0 ? `, ${away.length} fora de casa` : ""}`}
    >
      <Notices notices={notices} />
      <InstallCard />
      <Link href="/buscar" className="button main">
        Ver todos os livros
      </Link>
      <InfoHunter missing={missing.length} />
      <ReadingNow me={user.id} readers={readers} books={items} />
      <ReadingRow books={items.map(({ id, title, author, coverUrl }) => ({ id, title, author, coverUrl }))} />
      <BookRow title="Fora de casa" href="/buscar?status=fora" books={away} />
      <BookRow title="Adicionados por último" href="/buscar?sort=recentes" books={recent} />
      <Recommended books={recommended} />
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
