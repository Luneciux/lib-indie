import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";
import { BookChanges } from "@/components/book-changes";
import { BookRow } from "@/components/book-row";
import { BuyReel } from "@/components/buy-reel";
import { Cover } from "@/components/cover";
import { CoverPicker } from "@/components/cover-picker";
import { Greeting } from "@/components/greeting";
import { InfoHunter } from "@/components/info-hunter";
import { InstallCard } from "@/components/install-app";
import { LoanNotices } from "@/components/loan-notices";
import { LoadingScreen } from "@/components/loading-screen";
import { Notices } from "@/components/notices";
import { Landing } from "@/components/landing";
import { DuelInvite, LovedInvite } from "@/components/loved-invite";
import { NewsButton } from "@/components/news-button";
import { Tools } from "@/components/tools";
import { PlansToday } from "@/components/plan-today";
import { NextReads } from "@/components/next-reads";
import { ReviewReel } from "@/components/review-reel";
import { ChallengeInvites } from "@/components/challenge-invites";
import { TodayCard } from "@/components/today-card";
import { ReadingNow } from "@/components/reading-now";
import { ReadingRow } from "@/components/reading-row";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { WishReel } from "@/components/wish-reel";
import { Showcase, type ShowcaseItem } from "@/components/showcase";
// import { YearPile } from "@/components/year-pile";
import { getDb } from "@/db";
import { getChallengeInvites, getWeek } from "@/lib/checkins";
import { getGoals } from "@/lib/goals";
import { getBookChanges } from "@/lib/house-edits";
import { getLoanNotices } from "@/lib/lending";
import { booksMissingInfo, booksMissingIsbn, getNotices } from "@/lib/library";
import { Recommended } from "@/components/recommended";
import { friendsOfMine, recommendations } from "@/lib/friends";
import { getHomeBooks } from "@/lib/retro-books";
import { favoriteCard, raffleCard, streakCard, todayCard, weave, type HomeCard } from "@/lib/home-cards";
import { getMyPace } from "@/lib/page-pace";
import { getMyReads, getReadingNow, getReadShelf, readingOf, toReview } from "@/lib/reading";
import { currentUser } from "@/lib/session";
import { getSetup } from "@/lib/setup";
import { getMarks } from "@/lib/book-taste";
import { getTaste, showsBible } from "@/lib/taste";
import { groupCopies, tally } from "@/lib/shelf-filter";
import { getShelfItems } from "@/lib/shelf-items";
import { getPlanDays, savePlanDays } from "@/lib/plan-progress";
import { getRoadmaps, isOver } from "@/lib/roadmaps";
import { getWishList } from "@/lib/wishes";
import { nextReads } from "@/lib/suggestions";

export default async function Home() {
  const user = await currentUser();
  if (!user) return <Landing />;
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Shelf user={user} />
    </Suspense>
  );
}

async function Shelf({ user }: { user: { id: string; name: string } }) {
  const [setup, taste, bible] = await Promise.all([getSetup(getDb(), user.id), getTaste(getDb(), user.id), showsBible(getDb(), user.id)]);
  if (!setup.ready) redirect("/casa");
  // Uma vez para cada conta, também as que já existiam.
  if (!taste) redirect("/leitor");
  const [{ items, lists }, missing, notices, loans, readers, friends, reads, wishes, readShelf, changes, unnumbered, week, challenges, goals, plans, { retro, /* pile, */ memory }, pace, marks] = await Promise.all([
    getShelfItems(getDb(), user.id),
    booksMissingInfo(getDb(), user.id),
    getNotices(getDb(), user.id),
    getLoanNotices(getDb(), user.id),
    getReadingNow(getDb(), user.id),
    friendsOfMine(getDb(), user.id),
    getMyReads(getDb(), user.id),
    getWishList(getDb(), user.id),
    getReadShelf(getDb(), user.id),
    getBookChanges(getDb(), user.id),
    booksMissingIsbn(getDb(), user.id),
    getWeek(getDb(), user.id),
    getChallengeInvites(getDb(), user.id),
    getGoals(getDb(), user.id),
    getRoadmaps(getDb(), user.id),
    getHomeBooks(getDb(), user.id),
    getMyPace(getDb(), user.id),
    getMarks(getDb(), user.id),
  ]);
  const recommended = friends.length ? await recommendations(getDb(), user.id, friends) : [];

  if (items.length === 0)
    return (
      <Screen block title={<Greeting name={user.name} />} tagline="Sua estante está vazia. Comece por uma foto dela, ou adicione um livro.">
        <LoanNotices notices={loans} me={user.id} />
        <Notices notices={notices} />
        <ChallengeInvites invites={challenges} />
        <BookChanges changes={changes} brief />
        <PlansToday plans={plans} />
        {taste.loved === null ? <LovedInvite /> : taste.picks === null && <DuelInvite />}
        <NewsButton bible={bible} />
        <InstallCard />
        <Link href="/foto" className="button main">
          Importar por foto
        </Link>
        <Link href="/adicionar" className="button quiet">
          Adicionar um livro
        </Link>
        {!setup.solo && !setup.hasFamily && (
          <Link href="/familia" className="button quiet">
            Criar ou chamar a família
          </Link>
        )}
        {taste.genres.length + taste.authors.length + (taste.loved?.length ?? 0) > 0 && <BuyReel wanted={wishes} />}
      </Screen>
    );

  const planDays = plans.length ? await getPlanDays(getDb(), user.id, plans, isOver) : null;
  // Pega também o que foi lido por um caminho que não avisa os planos.
  if (plans.length) after(() => savePlanDays(getDb(), user.id, { undo: false }));
  const works = groupCopies(items).length;
  // Os atrasados vêm na frente.
  const away = items.filter((b) => b.withWhom && !b.withMe).sort((a, b) => Number(b.late) - Number(a.late));
  const recent = [...items].sort((a, b) => b.addedAt - a.addedAt);
  const showcase = groupCopies(recent.filter((b) => b.coverUrl)).slice(0, 9);
  const favorite = await favoriteCard(getDb(), user.id, items);
  // O último livro marcado vem na frente. Sem check-in, vale o que a pessoa começou por último.
  const current = readingOf(readShelf)
    .map(({ readingId, title, author, coverUrl }) => ({ id: readingId!, title, author, coverUrl }))
    .sort((a, b) => Number(b.id === week.lastBook) - Number(a.id === week.lastBook));
  const cards = [
    todayCard(plans),
    // Só para quem nunca cronometrou.
    !pace && { kind: "ritmo" as const, bookId: current[0]?.id ?? null },
    retro && { kind: "retro" as const, ...retro },
    raffleCard(readShelf, items),
    streakCard(week),
    favorite,
    // O mesmo livro não aparece em dois cartões.
    memory && !(favorite?.kind === "favorito" && favorite.book.id === memory.book.id) && { kind: "lembranca" as const, ...memory },
  ].filter((c): c is HomeCard => Boolean(c));
  // Os que ainda estão na fila da busca automática não entram.
  const bare = items.filter((b) => b.isMine && !b.coverUrl && !missing.some((m) => m.id === b.id));

  // Só devolver um livro é urgente. O resto espera em Avisos.
  const waiting = notices.count + loans.count + changes.length + challenges.length - Math.min(1, loans.returns.length);

  return (
    <Screen
      block
      hero={
        showcase.length >= 3 && (
          <Showcase items={weave<ShowcaseItem, ShowcaseItem>(cards, showcase.map(({ id, title, author, coverUrl }) => ({ kind: "livro", id, title, author, coverUrl })))} />
        )
      }
      title={<Greeting name={user.name} />}
      tagline={`${works} ${works === 1 ? "livro" : "livros"}${away.length > 0 ? `, ${away.length} fora de casa` : ""}`}
    >
      <TodayCard me={user.id} week={week} books={current} goals={goals} planDays={planDays} />
      <LoanNotices notices={{ ...loans, returns: loans.returns.slice(0, 1), turns: [], wanted: [] }} me={user.id} />
      {waiting > 0 && (
        <Link href="/avisos" className="card waiting">
          <b>{waiting === 1 ? "1 aviso esperando você" : `${waiting} avisos esperando você`}</b>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      )}
      <PlansToday plans={plans} />
      {taste.loved === null ? <LovedInvite /> : taste.picks === null && <DuelInvite />}
      {/* A pilha do ano está guardada, a pedido, até ser repensada. Para voltar, descomente aqui e no import, e em { retro, memory }.
      {pile && <YearPile pile={pile} />} */}
      <Tools bible={bible} />
      <InstallCard />
      <Link href="/buscar" className="button main">
        Ver todos os livros
      </Link>
      <InfoHunter missing={missing.length} isbns={unnumbered.length} />
      <ReadingNow me={user.id} readers={readers.filter((r) => r.userId !== user.id || r.bookId !== current[0]?.id)} books={items} />
      <ReviewReel books={toReview(readShelf)} />
      <NextReads books={nextReads(items, reads, taste, marks)} />
      <ReadingRow books={items.map(({ id, title, author, coverUrl }) => ({ id, title, author, coverUrl }))} />
      <BookRow title="Fora de casa" href="/buscar?status=fora" books={away} />
      <BookRow title="Adicionados por último" href="/buscar?sort=recentes" books={recent} />
      <Recommended books={recommended} />
      <WishReel books={wishes} />
      <BuyReel wanted={wishes} />
      {bare.length > 0 && (
        <section className="reel">
          <Link href="/capas">
            <h2>Sem capa</h2>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M9 5l7 7-7 7" />
            </svg>
          </Link>
          <ul>
            {bare.slice(0, 30).map((b) => (
              <li key={b.id}>
                <Sheet
                  title={b.title}
                  triggerClass="tile"
                  triggerLabel={`Escolher a capa de ${b.title}`}
                  trigger={
                    <>
                      <Cover title={b.title} author={b.author} url={null} />
                      <span className="caption">Escolher capa</span>
                    </>
                  }
                >
                  <CoverPicker bookId={b.id} title={b.title} author={b.author} current={null} />
                </Sheet>
              </li>
            ))}
          </ul>
        </section>
      )}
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
