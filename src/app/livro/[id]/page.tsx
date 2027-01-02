import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelRecall, deleteBook, deleteReview, finishReading, joinQueue, leaveQueue, recallBook, returnBook, setCopies, setCounts, setHouseOnly, setPrivacy, startReading, stopReading, updateBook } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { LoanTime } from "@/components/lent";
import { BookGoal } from "@/components/book-goal";
import { BookPace } from "@/components/book-pace";
import { BibleLinks } from "@/components/bible-links";
import { BookAbout } from "@/components/book-about";
import { Backdrop } from "@/components/backdrop";
import { BookTabs } from "@/components/book-tabs";
import { BookSharer } from "@/components/book-sharer";
import { CheckinForm } from "@/components/checkin-form";
import { Cover } from "@/components/cover";
import { CoverPicker } from "@/components/cover-picker";
import { LendForm } from "@/components/lend-form";
import { ListToggles } from "@/components/list-toggles";
import { PassForm } from "@/components/pass-form";
import { PdfButton, PdfLink } from "@/components/pdf-button";
import { PublicRating } from "@/components/public-rating";
import { Screen } from "@/components/screen";
import { SendText } from "@/components/share-link";
import { SetEditor } from "@/components/set-editor";
import { Stepper } from "@/components/stepper";
import { WishButton } from "@/components/wish-button";
import { MarkRead } from "@/components/mark-read";
import { Dots, Sheet, type SheetItem } from "@/components/sheet";
import { getDb } from "@/db";
import { formatDate, isLate } from "@/lib/dates";
import { GENRES, THEMES } from "@/lib/genres";
import { appUrl } from "@/lib/auth";
import { researchedLinks } from "@/lib/bible-research";
import { bibleLinks } from "@/lib/bible-shelf";
import { getBookSet } from "@/lib/book-sets";
import { getHomeBooks } from "@/lib/copies";
import { essaysOf } from "@/lib/essays";
import { getGoals } from "@/lib/goals";
import { getBookPace } from "@/lib/page-pace";
import { getQueue } from "@/lib/lending";
import { borrowerImages, familyChoices, getBook, getBorrowers, getHousehold } from "@/lib/library";
import { getLists } from "@/lib/lists";
import { getCopies, getMetrics, getReadingNow, reviewsOf } from "@/lib/reading";
import { average, formatScore } from "@/lib/review-score";
import { requireUser } from "@/lib/session";
import { getNewOwners } from "@/lib/pass-book";
import { getMyShare } from "@/lib/shares";
import { groupWorks, sameWork, titleKey } from "@/lib/title";
import { getSetup } from "@/lib/setup";
import { showsBible } from "@/lib/taste";
import { getWishes } from "@/lib/wishes";

const PRIVACY = [
  { value: "aberto", label: "Aberto", hint: "A família vê e pode emprestar" },
  { value: "bloqueado", label: "Bloqueado", hint: "A família vê, mas só você empresta" },
  { value: "escondido", label: "Escondido", hint: "Só você vê, nem a família nem os amigos" },
] as const;

/** O mesmo para quem usa só como catálogo. */
const SOLO_HINTS = {
  aberto: "Seus amigos no app veem e podem pedir",
  bloqueado: "Seus amigos no app veem, mas só você empresta",
  escondido: "Só você vê",
};

export default async function Livro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/livro/${id}`);
  const book = await getBook(getDb(), user.id, id);
  if (!book) notFound();
  const [borrowers, lists, { families, houses, members }, copies, readers, queue, share, wanted, set, home, { solo }, goals, imageOf, pace, bible, researched, newOwners] = await Promise.all([
    getBorrowers(getDb(), user.id, book.owners),
    getLists(getDb(), user.id),
    getHousehold(getDb(), user.id),
    getCopies(getDb(), user.id, book),
    getReadingNow(getDb(), user.id),
    getQueue(getDb(), book),
    getMyShare(getDb(), user.id, book.id),
    getWishes(getDb(), [user.id]),
    getBookSet(getDb(), user.id, book),
    book.canEdit ? getHomeBooks(getDb(), user.id) : [],
    getSetup(getDb(), user.id),
    getGoals(getDb(), user.id),
    borrowerImages(getDb(), user.id),
    getBookPace(getDb(), user.id, book),
    showsBible(getDb(), user.id),
    researchedLinks(getDb()),
    book.ownerId === user.id ? getNewOwners(getDb(), user.id) : [],
  ]);
  const ids = copies.map((c) => c.id);
  const family = members.map((m) => m.id);
  const [reviews, metrics, essays] = await Promise.all([reviewsOf(getDb(), ids, family), getMetrics(getDb(), user.id, ids), essaysOf(getDb(), ids, family)]);
  const score = average(reviews.map((r) => r.score));
  const mine = reviews.find((r) => r.userId === user.id);
  // Quem avaliou leu, mesmo sem ter marcado.
  const iRead = metrics.read || Boolean(mine);
  const reading = readers.filter((r) => copies.some((c) => c.id === r.bookId));
  const myReading = reading.find((r) => r.userId === user.id);
  const goal = goals.find((g) => ids.includes(g.bookId));
  const homeOf = (ownerId: string) => houses.find((h) => h.id === members.find((m) => m.id === ownerId)?.houseId)?.name;
  const jointHome = houses.find((h) => h.id === members.find((m) => m.id === user.id)?.houseId)?.jointBooks;
  const myCopies = copies.filter((c) => c.isMine).length;
  const iWant = wanted.some((w) => w.key === titleKey(book.title));
  const { loan } = book;
  const blocked = book.privacy === "bloqueado" && !book.isMine;
  // O meu livro que está com outra pessoa: o que falta é ele voltar.
  const lentByMe = book.isMine && loan !== null && loan.borrowerId !== user.id;
  const queued = queue.some((q) => q.id === user.id);
  // Em casa e de outra pessoa: o que eu faço é pedir. Quem marca o empréstimo é quem entrega.
  const toAsk = !book.isMine && loan === null;
  const canQueue = !queued && loan?.borrowerId !== user.id && (!book.isMine || loan !== null);
  const privacy = PRIVACY.find((p) => p.value === book.privacy)!;

  const waiting = queue.filter((q) => !book.owners.includes(q.id)).map((q) => ({ value: `user:${q.id}`, name: q.name, image: q.image }));

  // Dá para mexer no conjunto que está nos livros da casa. O da casa de outra pessoa só aparece.
  const homeIds = new Set(home.map((b) => b.id));
  const inSet = set?.books.find((b) => b.current && homeIds.has(b.id));
  const mySet = set && inSet ? { ...set, books: set.books.filter((b) => homeIds.has(b.id)) } : null;

  const coverPicker = (
    <>
      <CoverPicker bookId={book.id} title={book.title} author={book.author} current={book.coverUrl} />
      {!book.isMine && <p className="hint">{book.ownerName} recebe um aviso e pode desfazer.</p>}
    </>
  );

  const lendForm = (
    <LendForm bookId={book.id} owners={book.owners} groups={waiting.length ? [{ label: "Na fila para ler", options: waiting }, ...borrowers] : borrowers} families={solo ? [] : familyChoices(families, houses)} returnDays={book.returnDays} />
  );

  // Na página fica só o que se usa sempre. O resto mora aqui.
  const items: SheetItem[] = [
    // Enquanto leio, o botão da página é o de marcar a leitura. No livro dos outros, é o de pedir.
    ...((myReading || toAsk) && !loan && !blocked ? [{ label: "Emprestar", ...(toAsk && { hint: "Marcar com quem o livro ficou" }), panel: lendForm }] : []),
    { label: "Tempo por página", hint: "Descubra em quanto tempo você lê o livro", href: `/leitura/ritmo?livro=${myReading?.bookId ?? book.id}` },
    { label: "Modo concentração", hint: "Timer para ler este livro", href: `/leitura/foco?livro=${myReading?.bookId ?? book.id}` },
    ...(iRead ? [{ label: "Quiz do livro", hint: "Cinco perguntas para ver o que ficou", href: `/leitura/quiz/${book.id}` }] : []),
    { label: "Meta de leitura", hint: "Capítulos, minutos ou páginas por dia", href: `/leitura/meta/${myReading?.bookId ?? book.id}` },
    ...(myReading
      ? [
          {
            label: "Parei de ler",
            hint: "Sai da lista de quem está lendo, sem avaliar",
            panel: <ActionForm action={stopReading} submit="Parei de ler" hidden={{ bookId: myReading.bookId }} />,
          },
        ]
      : []),
    ...(canQueue && (lentByMe || myReading)
      ? [
          {
            label: toAsk ? "Pedir emprestado" : "Entrar na fila para ler",
            hint: loan ? "Para ler quando ele voltar" : `${book.ownerName} recebe o aviso`,
            panel: (
              <>
                <p>{loan ? `O livro está com ${loan.borrowerName}. Na fila, todos sabem que você quer ler quando ele voltar.` : `O livro está em casa. ${book.ownerName} recebe o seu pedido e marca o empréstimo quando entregar.`}</p>
                <ActionForm action={joinQueue} submit={toAsk ? "Pedir emprestado" : "Entrar na fila"} pendingLabel="Um instante…" hidden={{ bookId: book.id }} />
              </>
            ),
          },
        ]
      : []),
    {
      label: "Listas",
      panel: (
        <ListToggles
          bookId={book.id}
          lists={lists.map((l) => ({ id: l.id, name: l.name, has: l.bookIds.includes(book.id) }))}
        />
      ),
    },
    { label: "Livro citado neste", hint: "Ache e guarde em Quero ler, mesmo sem ter", href: "/descobrir" },
    {
      label: "PDF do livro",
      hint: "Para ler neste aparelho",
      panel: (
        <>
          <p>O arquivo fica só neste aparelho. Ninguém mais recebe.</p>
          <PdfButton bookId={book.id} />
        </>
      ),
    },
    {
      label: "Recomendar por link",
      hint: "Com a sua avaliação, para qualquer pessoa",
      panel: (
        <BookSharer
          bookId={book.id}
          title={book.title}
          author={book.author}
          url={share && `${appUrl()}/r/${share.code}`}
          audio={share?.withAudio ?? false}
          hasReview={Boolean(mine)}
          hasAudio={mine?.hasAudio ?? false}
        />
      ),
    },
  ];
  if (loan && loan.borrowerId !== user.id) {
    const asked = loan.recalledAt !== null;
    const message = `Oi, ${loan.borrowerName.split(" ")[0]}! Você ainda está com o livro ${book.title}? Precisamos dele de volta, quando puder.`;
    items.unshift({
      label: asked ? "Mandado de busca enviado" : "Pedir de volta",
      hint: asked ? `Pedido em ${formatDate(loan.recalledAt!)}` : `Mandado de busca para ${loan.borrowerName}`,
      panel: (
        <>
          <p>
            {loan.borrowerId
              ? `${loan.borrowerName} vê o aviso na tela inicial sempre que abre o app, até o livro voltar.`
              : `${loan.borrowerName} não tem conta no app, então não vê o aviso. Mande a mensagem abaixo.`}
          </p>
          {!asked && <ActionForm action={recallBook} submit="Pedir de volta" pendingLabel="Pedindo…" hidden={{ bookId: book.id }} />}
          <SendText title={`Pedir ${book.title} de volta`} text={message} label="Mandar por mensagem" />
          {asked && (book.isMine || loan.recalledBy === user.id) && (
            <ActionForm action={cancelRecall} submit="Cancelar pedido" pendingLabel="Cancelando…" tone="quiet" hidden={{ bookId: book.id }} />
          )}
        </>
      ),
    });
  }
  // O que foi terminado no app já diz quando e como: só sai pelo histórico.
  if (metrics.read && !metrics.finished)
    items.push({
      label: metrics.counts ? "Tirar das métricas" : "Contar nas métricas",
      hint: metrics.counts ? "Você só marcou como lido, e hoje ele conta" : "Hoje ele aparece como lido, mas não conta",
      panel: (
        <>
          <p>{metrics.counts ? "O livro continua em Já li, mas sai das badges, do nível e da retrospectiva. Uma badge que dependia dele pode voltar um nível." : "O livro passa a contar nas badges, no nível e na retrospectiva."}</p>
          <ActionForm action={setCounts} submit={metrics.counts ? "Tirar das métricas" : "Contar nas métricas"} hidden={{ bookId: book.id, counts: metrics.counts ? "nao" : "sim" }} />
        </>
      ),
    });
  items.push({ label: "Meu histórico com o livro", hint: "O que você já fez com ele, e como limpar", href: `/livro/${book.id}/historico` });
  if (mine)
    items.push({
      label: "Apagar a minha avaliação",
      danger: true,
      panel: <ActionForm action={deleteReview} submit="Apagar avaliação" tone="danger" hidden={{ bookId: book.id }} />,
    });
  const added = book.ownerId === user.id;
  // Quem mora com o dono também mexe, e o dono recebe um aviso com a opção de desfazer.
  const warns = !book.isMine && <p className="hint">O livro é de {book.ownerName}, que recebe um aviso e pode desfazer.</p>;
  if (book.canEdit)
    items.push(
      {
        label: "Editar livro",
        hint: "Título, autor, ISBN, gênero, temas e anotações",
        panel: (
          <ActionForm action={updateBook} submit="Salvar" hidden={{ bookId: book.id, isbnBefore: book.isbn ?? "" }}>
            <label>
              Título
              <input name="title" defaultValue={book.title} required maxLength={300} />
            </label>
            <label>
              Autor
              <input name="author" defaultValue={book.author} maxLength={300} />
            </label>
            <label>
              ISBN
              <input name="isbn" defaultValue={book.isbn ?? ""} inputMode="numeric" maxLength={20} autoComplete="off" />
              <small>O número da contracapa, que diz qual é a sua edição</small>
            </label>
            <label>
              Gênero
              <select name="genre" defaultValue={book.genre}>
                <option value="">Sem gênero</option>
                {GENRES.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Temas</legend>
              <div className="chips wrap">
                {THEMES.map((t) => (
                  <label key={t}>
                    <input type="checkbox" name="themes" value={t} defaultChecked={book.themes.includes(t)} />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              Anotações
              <textarea name="notes" defaultValue={book.notes} rows={3} maxLength={2000} />
            </label>
            {warns}
          </ActionForm>
        ),
      },
      { label: "Trocar ou ajustar a capa", panel: coverPicker },
      {
        label: "Box, coleção ou continuações",
        hint: mySet ? mySet.name : "Junte os livros que andam juntos",
        panel: (
          <SetEditor
            // O exemplar que está no conjunto é o que vale, mesmo que a página seja de outro.
            book={{ id: inSet?.id ?? book.id, title: book.title, author: book.author, coverUrl: book.coverUrl }}
            set={mySet}
            others={groupWorks(home.filter((b) => !sameWork(b, book) && !mySet?.books.some((x) => sameWork(x, b)))).map(([b]) => ({ id: b!.id, title: b!.title, author: b!.author, coverUrl: b!.coverUrl ?? null }))}
          />
        ),
      },
      ...(book.isMine ? [
      {
        label: book.joint ? "Quantas cópias a casa tem" : "Quantas cópias eu tenho",
        hint: myCopies === 1 ? "Uma" : `${myCopies} cópias`,
        panel: (
          <ActionForm action={setCopies} submit="Salvar" hidden={{ bookId: book.id }}>
            <Stepper name="copies" label="Cópias" initial={myCopies} />
            <p className="hint">Cada cópia pode ser emprestada para uma pessoa. Se diminuir, o histórico das que saem fica neste livro.</p>
          </ActionForm>
        ),
      },
      {
        label: "Quem pode ver",
        hint: privacy.label,
        panel: (
          <ActionForm action={setPrivacy} submit="Salvar" hidden={{ bookId: book.id }}>
            {PRIVACY.filter((p) => p.value !== "escondido" || added).map((p) => (
              <label key={p.value} className="check">
                <input type="radio" name="privacy" value={p.value} defaultChecked={p.value === book.privacy} />
                <span>
                  {p.label}
                  <small>{solo ? SOLO_HINTS[p.value] : !book.joint ? p.hint : p.value === "bloqueado" ? "A família vê, mas só quem mora na casa empresta" : p.value === "escondido" ? "Só você vê, e o livro deixa de ser da casa" : p.hint}</small>
                </span>
              </label>
            ))}
          </ActionForm>
        ),
      },
      ] : []),
      ...(added && book.privacy !== "escondido"
        ? [
            {
              label: "Passar para outro dono",
              hint: "O livro é de outra pessoa, ou você deu para ela",
              panel: (
                <PassForm
                  bookId={book.id}
                  people={newOwners.filter((p) => !book.owners.includes(p.id))}
                  holder={loan && { id: loan.borrowerId, name: loan.borrowerName }}
                  hasNotes={Boolean(book.notes)}
                />
              ),
            },
          ]
        : []),
      {
        label: "Tirar da biblioteca",
        danger: true,
        panel: (
          <>
            <p>
              {added
                ? "O livro e o histórico de empréstimos dele serão apagados."
                : `O livro sai da estante, e ${book.addedBy} recebe um aviso para confirmar ou trazer de volta.`}
            </p>
            <ActionForm action={deleteBook} submit={added ? "Apagar livro" : "Tirar da estante"} tone="danger" hidden={{ bookId: book.id }} />
          </>
        ),
      },
    );

  const paceCard = <BookPace bookId={myReading?.bookId ?? book.id} pace={pace} goal={goal && goal.unit !== "capitulos" ? { unit: goal.unit, perDay: goal.perDay } : null} />;
  // Acabou de dizer que vai ler: o convite para cronometrar vem logo abaixo dos botões.
  const inviteFirst = Boolean(myReading) && !pace.here;

  const ownsHouse = book.houseOwner?.id === user.id;
  if (ownsHouse && !solo && book.privacy !== "escondido")
    items.push({
      label: book.houseOnly ? "Mostrar para a família" : "Esconder da família",
      hint: book.houseOnly ? "Agora só a casa vê" : `Só quem mora em ${book.house} continua vendo`,
      panel: (
        <>
          <p>
            {book.houseOnly
              ? "A família volta a ver o livro, e os amigos também."
              : "Some da estante da família e dos amigos. Quem mora na casa continua vendo e emprestando."}
          </p>
          <ActionForm
            action={setHouseOnly}
            submit={book.houseOnly ? "Mostrar" : "Esconder"}
            hidden={{ bookId: book.id, ...(!book.houseOnly && { houseOnly: "on" }) }}
          />
        </>
      ),
    });

  // Com quem pegou o livro, não há ação principal: os ícones descem para a linha da leitura.
  const hasMain = Boolean(myReading) || lentByMe || !loan || canQueue;
  const tools = (
    <div className="tools">
      <Link href={`/leitura/foco?livro=${myReading?.bookId ?? book.id}`} className="round" aria-label="Modo concentração" title="Modo concentração">
        <svg viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="13.5" r="7.5" />
          <path d="M12 9.5v4l2.5 2M9.5 2.8h5" />
        </svg>
      </Link>
      {(iWant || (!iRead && !myReading)) && (
        <WishButton round book={{ title: book.title, author: book.author, coverUrl: book.coverUrl }} on={iWant} />
      )}
    </div>
  );

  return (
    <Screen
      back="/"
      hero={<Backdrop url={book.coverUrl} />}
      menu={<Sheet title={book.title} trigger={<Dots />} triggerLabel="Opções do livro" items={items} />}
    >
      <BookTabs bookId={book.id} current="livro" count={essays.length} />
      <section className="book">
        {book.canEdit ? (
          <Sheet
            title="Escolher a capa"
            triggerClass="cover-button"
            triggerLabel="Escolher outra capa"
            trigger={
              <>
                <Cover title={book.title} author={book.author} url={book.coverUrl} natural />
                <span className="badge">Trocar capa</span>
              </>
            }
          >
            {coverPicker}
          </Sheet>
        ) : (
          <Cover title={book.title} author={book.author} url={book.coverUrl} natural />
        )}
        <h1>{book.title}</h1>
        {book.author && <p>{book.author}</p>}
        {iRead && (
          <Link href="/listas/ja-li" className="read-mark">
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            Você já leu
          </Link>
        )}
        {(!book.isMine || book.house) && (
          <p className="hint">
            {book.joint ? `Livro da casa, ${book.ownerName}` : book.isMine ? "Livro seu" : `Livro de ${book.ownerName}`}
            {!book.joint && book.house && `, ${book.house}`}
          </p>
        )}
        {(book.genre || book.themes.length > 0 || book.privacy !== "aberto" || book.houseOnly) && (
          <div className="chips wrap">
            {book.privacy !== "aberto" && <span>{privacy.label}</span>}
            {book.houseOnly && <span>Só a casa vê</span>}
            {book.genre && <Link href={`/buscar?genre=${encodeURIComponent(book.genre)}`}>{book.genre}</Link>}
            {book.themes.map((t) => (
              <Link key={t} href={`/buscar?theme=${encodeURIComponent(t)}`}>
                {t}
              </Link>
            ))}
          </div>
        )}
        {book.houseOnly && book.isMine && !ownsHouse && (
          <p className="hint">{book.houseOwner?.name ?? "O responsável pela casa"} escondeu este livro da família.</p>
        )}
        {book.notes && <p className="notes">{book.notes}</p>}
        <div className="actions">
          {hasMain && (
            <div>
              {myReading ? (
                <Sheet title="Li hoje" trigger="Li hoje" triggerClass="button main">
                  <CheckinForm books={[{ id: myReading.bookId, title: book.title, chapters: goals.some((g) => g.bookId === myReading.bookId && g.chapters > 0) }]} />
                </Sheet>
              ) : lentByMe ? (
                <ActionForm action={returnBook} submit="Voltou para a estante" pendingLabel="Um instante…" hidden={{ bookId: book.id }} />
              ) : toAsk ? (
                queued ? (
                  <ActionForm action={leaveQueue} submit="Cancelar pedido" pendingLabel="Cancelando…" tone="quiet" hidden={{ bookId: book.id }} />
                ) : (
                  <ActionForm action={joinQueue} submit="Pedir emprestado" pendingLabel="Pedindo…" hidden={{ bookId: book.id }} />
                )
              ) : !loan ? (
                <Sheet title="Emprestar" trigger="Emprestar" triggerClass="button main">
                  {lendForm}
                </Sheet>
              ) : (
                canQueue && <ActionForm action={joinQueue} submit="Entrar na fila" pendingLabel="Entrando…" hidden={{ bookId: book.id }} />
              )}
              {tools}
            </div>
          )}
          <div>
            {myReading ? (
              <ActionForm action={finishReading} submit="Terminei" pendingLabel="Um instante…" tone="quiet" hidden={{ bookId: myReading.bookId }} />
            ) : (
              <ActionForm action={startReading} submit={iRead ? "Ler de novo" : "Estou lendo"} pendingLabel="Um instante…" tone="quiet" hidden={{ bookId: book.id }} />
            )}
            {!iRead && !myReading && <MarkRead bookId={book.id} />}
            <PdfLink bookId={book.id} />
            {!hasMain && tools}
          </div>
        </div>
      </section>

      {inviteFirst && paceCard}

      {toAsk && queued ? (
        <p className="empty">Você pediu este livro. {book.ownerName} vê o aviso e marca o empréstimo quando entregar.</p>
      ) : (
        !loan && blocked && <p className="empty">{book.ownerName} bloqueou este livro. Você pode pedir, e só {book.joint ? "quem mora na casa" : "o dono"} empresta.</p>
      )}

      {queue.length > 0 && (
        <section className="card">
          <h2>Fila para ler</h2>
          <ol className="queue">
            {queue.map((q) => (
              <li key={q.id}>
                <Avatar name={q.name} image={q.image} />
                <span>
                  <b>{q.id === user.id ? "Você" : q.name}</b>
                  <small>Pediu em {formatDate(q.since)}</small>
                </span>
                {(q.id === user.id || book.isMine) && (
                  <ActionForm action={leaveQueue} submit={q.id === user.id ? "Sair" : "Tirar"} pendingLabel="…" tone="quiet" hidden={{ bookId: book.id, userId: q.id }} />
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {set && set.books.length > 1 && (
        <section className="reel volumes">
          <h2>{set.name}</h2>
          <small>
            {{ box: "Box", colecao: "Coleção", serie: "Série" }[set.kind]} com {set.books.length} livros
          </small>
          <ul>
            {set.books.map((b, i) => (
              <li key={b.id}>
                <Link href={`/livro/${b.id}`} className="tile" aria-current={b.current ? "page" : undefined}>
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                  <span className="caption">
                    {i + 1}º{b.current ? ", este aqui" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reading.length > 0 && (
        <ul className="readers">
          {reading.map((r) => (
            <li key={r.userId}>
              <Avatar name={r.name} image={r.image} />
              <span>
                <b>{r.userId === user.id ? "Você está lendo" : `${r.name} está lendo`}</b>
                <small>Desde {formatDate(r.startedAt)}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {loan && (
        <section className={isLate(loan.dueOn) ? "card loan late" : "card loan"}>
          <div className="holder">
            <Avatar name={loan.borrowerName} image={imageOf(loan)} tone={loan.borrowerId ? "account" : "saved"} />
            <span>
              <small>Está com</small>
              <h2>{loan.borrowerId === user.id ? "Você" : loan.borrowerName}</h2>
            </span>
          </div>
          {loan.dueOn && <LoanTime lentAt={loan.lentAt} dueOn={loan.dueOn} />}
          <dl>
            {loan.house && (
              <>
                <dt>Casa</dt>
                <dd>{loan.house}</dd>
              </>
            )}
            {loan.contact && (
              <>
                <dt>Contato</dt>
                <dd>{loan.contact}</dd>
              </>
            )}
            {loan.address && (
              <>
                <dt>Endereço</dt>
                <dd>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loan.address)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {loan.address}
                  </a>
                </dd>
              </>
            )}
          </dl>
          {loan.recalledAt && (
            <p className="doubt">
              {loan.recalledBy === user.id ? "Você" : (members.find((m) => m.id === loan.recalledBy)?.name ?? "A família")} pediu de volta em{" "}
              {formatDate(loan.recalledAt)}
            </p>
          )}
          {(!lentByMe || myReading) && <ActionForm action={returnBook} submit="Voltou para a estante" hidden={{ bookId: book.id }} />}
        </section>
      )}

      {(goal || myReading || (!iRead && (!loan || loan.borrowerId === user.id))) && <BookGoal bookId={myReading?.bookId ?? book.id} goal={goal} reading={Boolean(myReading)} />}

      {!inviteFirst && (pace.here || (!iRead && (!loan || loan.borrowerId === user.id))) && paceCard}

      {bible && <BibleLinks links={bibleLinks(book, researched)} />}

      <BookAbout bookId={book.id} title={book.title} author={book.author} key={`${book.id}|${book.title}|${book.author}`} />

      {copies.length > 1 && (
        <section className="card">
          <h2>{copies.length} exemplares</h2>
          <ul className="copies-list">
            {copies.map((c) => {
              const home = homeOf(c.ownerId);
              return (
                <li key={c.id}>
                  <Link href={`/livro/${c.id}`} aria-current={c.id === book.id ? "page" : undefined}>
                    <span>
                      <b>{home ?? (solo ? "Na sua estante" : "Sem casa definida")}</b>
                      <small>
                        {c.isMine ? (jointHome && c.privacy !== "escondido" ? "Da casa" : "Seu") : `De ${c.ownerName}`}
                        {c.id === book.id && ", é este aqui"}
                      </small>
                    </span>
                    <i className={c.loan ? "status out" : "status"}>{c.loan ? `com ${c.loan.borrowerName}` : "em casa"}</i>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card reviews">
        <div className="scores">
          <p>
            <b className="big-score">{score === null ? "–" : formatScore(score)}</b>
            <small>{solo ? (reviews.length ? "Sua nota" : "Você ainda não avaliou") : reviews.length ? `Nota da família, ${reviews.length} ${reviews.length === 1 ? "opinião" : "opiniões"}` : "Ninguém da família avaliou"}</small>
          </p>
          <PublicRating bookId={book.id} />
          {iRead && (
            <Link href={`/livro/${book.id}/avaliar`} className="button quiet small">
              {mine ? "Mudar a minha nota" : "Avaliar"}
            </Link>
          )}
        </div>
        {(reviews.length > 0 || essays.length > 0) && (
          <Link href={`/livro/${book.id}/resenhas`} className="button quiet">
            {essays.length > 0 ? "Ler as opiniões e resenhas" : reviews.length === 1 ? "Ver a opinião" : "Ver as opiniões"}
          </Link>
        )}
      </section>

      {book.history.length > 0 && (
        <section className="card">
          <h2>Já passou por</h2>
          <ul className="history">
            {book.history.map((h) => (
              <li key={h.id}>
                <b>{h.borrowerName}</b>
                <small>
                  {formatDate(h.lentAt)} a {formatDate(h.returnedAt!)}
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
