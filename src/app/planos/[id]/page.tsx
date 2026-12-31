import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { balancePlan, deletePlan, removePlanBook, reopenPlanBook, setPlanPages, startPlanNow } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { HistoryMap } from "@/components/history-map";
import { Cover } from "@/components/cover";
import { AddPlanBooks, MoveButtons, PageHunter } from "@/components/plan-parts";
import { PageForms, PlanToday } from "@/components/plan-today";
import { RelatedShelf } from "@/components/related-shelf";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { planMap } from "@/lib/bible-map";
import { relatedTo } from "@/lib/bible-related";
import { relatedBooks } from "@/lib/bible-shelf";
import { getBibleReads } from "@/lib/bible-reads";
import { BIBLE, type Chapter } from "@/lib/bible";
import { formatDay, formatShortDay } from "@/lib/dates";
import { getShelf } from "@/lib/library";
import { getCandidates } from "@/lib/plan-candidates";
import { planKind } from "@/lib/plan-kind";
import { getRoadmap, isOver, type PlanView } from "@/lib/roadmaps";
import { requireUser } from "@/lib/session";
import { sameWork } from "@/lib/title";

const monthOf = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
const thousands = (n: number) => n.toLocaleString("pt-BR");

export default async function Plano({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/planos/${id}`);
  const plan = await getRoadmap(getDb(), user.id, id);
  if (!plan) notFound();
  const { books, bible } = plan;
  const [candidates, reads] = await Promise.all([plan.pace === null ? [] : getCandidates(getDb(), user.id), bible ? getBibleReads(getDb(), user.id) : []]);
  // Livros da estante sobre o que o plano manda ler hoje.
  const reading: Chapter[] = plan.passages ? plan.passages.today.flatMap((p) => p.slices) : (bible?.today ?? []);
  const chaptersOf = (id: string) => reading.filter((c) => c.book === id).map((c) => c.chapter);
  const related = reading.length ? relatedBooks(await getShelf(getDb(), user.id)) : {};
  const free = candidates.filter((c) => !plan.items.some((b) => sameWork(b, c)));
  // Com tudo já lido antes, não há o que mapear.
  // O plano pronto tem a ordem dele, com trechos e releituras: o mapa por capítulo não serve.
  const map = bible?.total && !plan.bibleReady ? planMap({ books: plan.bibleBooks, timeline: plan.bibleTimeline, again: plan.bibleAgain, startsOn: plan.startsOn, today: plan.today, due: bible.today }, reads) : null;
  const over = isOver(plan);
  const late = books?.late || bible?.late;
  const hurry = books && books.started && !books.late && books.perDay > books.planned * 1.15;
  return (
    <Screen
      block
      back="/planos"
      title={plan.name}
      tagline={[planKind(plan).title, books && `${plan.items.length} ${plan.items.length === 1 ? "livro" : "livros"}`, bible && `${thousands(bible.total)} capítulos`].filter(Boolean).join(" · ")}
      menu={
        <Sheet
          title={plan.name}
          trigger={<Dots />}
          triggerLabel="Opções do plano"
          items={[
            { label: "Mudar o plano", hint: "Nome, datas, ritmo e dias de leitura", href: `/planos/${id}/editar` },
            ...(books && !plan.autoOrder
              ? [
                  {
                    label: "Equilibrar a ordem",
                    hint: "Alterna livros grandes e pequenos",
                    panel: (
                      <>
                        <p>O app troca a ordem dos livros que você ainda não começou. Uma série continua na ordem dela.</p>
                        <ActionForm action={balancePlan} submit="Equilibrar" hidden={{ id }} />
                      </>
                    ),
                  },
                ]
              : []),
            {
              label: "Apagar o plano",
              danger: true,
              panel: (
                <>
                  <p>O plano some. Os livros continuam na estante, e o que você marcou como lido continua lido.</p>
                  <ActionForm action={deletePlan} submit="Apagar" pendingLabel="Apagando…" tone="danger" hidden={{ id }} />
                </>
              ),
            },
          ]}
        />
      }
    >
      <PageHunter planId={id} left={plan.unchecked} />
      <section className="card">
        <h2>{over ? "Plano terminado" : plan.today < plan.startsOn ? "Prepare-se" : "Hoje"}</h2>
        {over ? <p>Você leu tudo o que tinha planejado.</p> : <PlanToday plan={plan} />}
        {late && !over && (
          <p className="hint">
            O prazo passou e ainda falta leitura. <Link href={`/planos/${id}/editar`}>Mudar as datas</Link>
          </p>
        )}
        {hurry && (
          <p className="hint">
            São {books.perDay} páginas por dia para terminar no prazo. No começo eram {books.planned}. <Link href={`/planos/${id}/editar`}>Mudar o ritmo</Link>
          </p>
        )}
      </section>

      {BIBLE.filter((b) => relatedTo(related[b.id], chaptersOf(b.id)).length > 0).map((b) => (
        <div key={b.id} className="card">
          <RelatedShelf about={b.name} books={related[b.id]} chapters={chaptersOf(b.id)} />
        </div>
      ))}

      {bible && (
        <section className="card">
          <h2>Bíblia</h2>
          {bible.total === 0 ? (
            <p>Você já tinha lido tudo o que está neste plano.</p>
          ) : (
            <>
              <p>
                {thousands(bible.done)} de {thousands(bible.total)} capítulos, até {formatDay(bible.endsOn)}
              </p>
              <progress className="thick" value={bible.done} max={bible.total} aria-label="Capítulos lidos no plano" />
            </>
          )}
          {plan.bibleReady && !bible.started && bible.total > 0 && <ActionForm action={startPlanNow} submit="Começar hoje" pendingLabel="Começando…" tone="quiet" hidden={{ id }} />}
        </section>
      )}

      {bible && map && (
        <section className="map-section">
          <h2>{plan.bibleTimeline ? "O mapa da história" : "O mapa da leitura"}</h2>
          {bible.started ? (
            <p className="hint">Toque em uma parte para abrir e nos capítulos para marcar o que leu hoje.</p>
          ) : (
            <div className="start-now">
              <p className="hint">Dá para explorar desde já. Para marcar capítulos, o plano precisa ter começado.</p>
              <ActionForm action={startPlanNow} submit="Começar hoje" pendingLabel="Começando…" tone="quiet" hidden={{ id }} />
            </div>
          )}
          <HistoryMap eras={map} open={bible.started} />
          {plan.bibleTimeline && (
            <details>
              <summary>De onde vem esta ordem</summary>
              <p className="hint">
                A sequência foi montada para este app e comparada com planos cronológicos conhecidos. As explicações seguem uma leitura conservadora, próxima da tradição batista reformada, e as datas são aproximadas. Quando há mais de uma posição séria, o momento traz O que se discute, e O cético comenta mostra o que muitos estudiosos diriam. Os textos foram escritos e revisados com IA.
              </p>
            </details>
          )}
          <Link href="/biblia" className="link">
            Marcar livros que eu já tinha lido
          </Link>
        </section>
      )}

      {plan.pace !== null && (
        <section className="path">
          <header>
            <h2>Seu roadmap</h2>
            {books && (
              <p>
                {thousands(books.read)} de {thousands(books.total)} páginas
                {books.schedule.length > 0 && `, até ${formatDay(books.endsOn)}`}
              </p>
            )}
            {books && <progress className="thick" value={books.read} max={books.total} aria-label="Páginas lidas no plano" />}
          </header>
          {books ? <Path plan={plan} books={books} /> : <p className="empty">O plano está sem livros.</p>}
          <Sheet title="Pôr mais livros" trigger="Pôr mais livros" triggerClass="button quiet">
            <AddPlanBooks planId={id} books={free} />
          </Sheet>
        </section>
      )}
    </Screen>
  );
}

/** O caminho do plano: o que já foi, o de agora e os próximos, mês a mês. */
function Path({ plan, books }: { plan: PlanView; books: NonNullable<PlanView["books"]> }) {
  const order = books.schedule.map((s) => s.book.id);
  const current = plan.today >= plan.startsOn ? order[0] : undefined;
  const stops = [
    ...books.done.map((book) => ({ book, month: monthOf(book.doneOn!), when: `Terminado em ${formatShortDay(book.doneOn!)}` })),
    ...books.schedule.map(({ book, startsOn, endsOn }) => ({
      book,
      month: monthOf(startsOn),
      when: startsOn === endsOn ? formatShortDay(startsOn) : `${formatShortDay(startsOn)} a ${formatShortDay(endsOn)}`,
    })),
  ];
  return (
    <ol className="stops">
      {stops.map(({ book, month, when }, i) => (
        <Fragment key={book.id}>
          {stops[i - 1]?.month !== month && <li className="month">{month}</li>}
          <li className={book.doneOn ? "stop done" : book.id === current ? "stop now" : "stop"}>
            <Sheet
              title={book.title}
              triggerClass="stop-card"
              trigger={
                <>
                  <Cover title={book.title} author={book.author} url={book.coverUrl} />
                  <span>
                    <b>{book.title}</b>
                    <small>{when}</small>
                    <small>
                      {book.pagesFrom === "exata" || book.pagesFrom === "minha" ? `${book.pages} páginas` : book.pagesFrom ? `Cerca de ${book.pages} páginas` : `Páginas não encontradas, contei ${book.pages}`}
                    </small>
                    {!book.doneOn && book.page > 0 && <progress value={Math.min(book.page, book.pages)} max={book.pages} aria-label={`Parei na página ${book.page}`} />}
                  </span>
                </>
              }
            >
              {book.bookId && (
                <Link href={`/livro/${book.bookId}`} className="button quiet">
                  Abrir o livro
                </Link>
              )}
              {book.doneOn ? (
                <>
                  {book.bookId && (
                    <Link href={`/livro/${book.bookId}/avaliar`} className="button main">
                      Avaliar
                    </Link>
                  )}
                  <ActionForm action={reopenPlanBook} submit="Ainda não terminei" tone="quiet" hidden={{ itemId: book.id }} />
                </>
              ) : (
                <>
                  <PageForms book={book} />
                  <MoveButtons planId={plan.id} order={order} id={book.id} />
                  <ActionForm action={setPlanPages} submit="Salvar páginas" tone="quiet" hidden={{ itemId: book.id }}>
                    <label>
                      Quantas páginas o seu livro tem?
                      <input name="pages" type="number" inputMode="numeric" min={1} max={9999} required defaultValue={book.pagesFrom ? book.pages : undefined} />
                    </label>
                  </ActionForm>
                </>
              )}
              <ActionForm action={removePlanBook} submit="Tirar do plano" tone="danger" hidden={{ itemId: book.id }} />
            </Sheet>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
