import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type CSSProperties } from "react";
import { balancePlan, deletePlan, removePlanBook, reopenPlanBook, setPlanPages } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { AddPlanBooks, MoveButtons, PageHunter } from "@/components/plan-parts";
import { PageForms, PlanToday } from "@/components/plan-today";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { BIBLE, bibleProgress } from "@/lib/bible";
import { getBibleReads } from "@/lib/bible-reads";
import { formatDay, formatShortDay } from "@/lib/dates";
import { getCandidates } from "@/lib/plan-candidates";
import { paceLabel } from "@/lib/roadmap";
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
  const free = candidates.filter((c) => !plan.items.some((b) => sameWork(b, c)));
  const chapters = bibleProgress(plan.bibleAgain ? reads.filter((r) => r.day !== null && r.day >= plan.startsOn) : reads);
  const over = isOver(plan);
  const late = books?.late || bible?.late;
  const hurry = books && books.started && !books.late && books.perDay > books.planned * 1.15;
  return (
    <Screen
      block
      back="/planos"
      title={plan.name}
      tagline={[books && `${plan.items.length} ${plan.items.length === 1 ? "livro" : "livros"}, ${paceLabel(plan.pace!)}`, bible && `${thousands(bible.total)} capítulos da Bíblia`].filter(Boolean).join(" · ")}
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
          {bible.moments && bible.moments.length > 0 && (
            <details>
              <summary>Linha do tempo</summary>
              <ol className="stops">
                {bible.moments.map((m, i) => (
                  <li key={m.title} className={m.done === m.total ? "stop done" : i === bible.moments!.findIndex((x) => x.done < x.total) ? "stop now" : "stop"}>
                    <span className="moment">
                      <b>{m.title}</b>
                      <small>{m.chapters}</small>
                      <small>
                        {m.done} de {m.total}
                      </small>
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          )}
          <details>
            <summary>Livros da Bíblia no plano</summary>
            <ul className="bible-books small">
              {BIBLE.filter((b) => plan.bibleBooks.includes(b.id)).map((b) => (
                <li key={b.id} style={{ "--read": `${(chapters.get(b.id)! / b.chapters) * 100}%` } as CSSProperties} className={chapters.get(b.id) === b.chapters ? "full" : undefined}>
                  <span className="bible-book">
                    <b>{b.name}</b>
                    <small>
                      {chapters.get(b.id)} de {b.chapters}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          </details>
          <Link href="/biblia" className="button quiet">
            Ver e marcar capítulos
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
