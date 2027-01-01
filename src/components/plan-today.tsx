import Link from "next/link";
import { finishPlanBook, setPlanPage } from "@/app/actions";
import { momentOf } from "@/lib/bible-timeline";
import { addDays, formatDay } from "@/lib/dates";
import { readyPlan } from "@/lib/ready-plans";
import { isOver, type PlanView } from "@/lib/roadmaps";
import { ActionForm } from "./action-form";
import { ChapterChips } from "./chapter-chips";
import { Passages } from "./passages";
import { Cover } from "./cover";
import { Sheet } from "./sheet";

const pagesOf = (n: number) => `${n} ${n === 1 ? "página" : "páginas"}`;

/** Quem não está com a Bíblia por perto lê aqui, e marca no fim. */
const ReadHere = ({ planId, items }: { planId: string; items: { done: boolean }[] }) =>
  items.some((i) => !i.done) && (
    <Link href={`/biblia/ler?plano=${planId}`} className="button quiet small read-here">
      Ler no app
    </Link>
  );

/** A leitura de hoje de um plano: capítulos para marcar e até que página ir. */
export function PlanToday({ plan, brief }: { plan: PlanView; /** Na tela inicial, sem o que é só para adiantar. */ brief?: boolean }) {
  const { bible, books, passages } = plan;
  const ready = readyPlan(plan.bibleReady);
  if (plan.today < plan.startsOn) {
    const daily = [ready ? bible!.total > 0 && (ready.pace?.replace(" por dia", " da Bíblia") ?? "um pouco da Bíblia") : bible?.total && `${bible.perDay} ${bible.perDay === 1 ? "capítulo" : "capítulos"} da Bíblia`, books && pagesOf(books.perDay)].filter(Boolean).join(" e ");
    return (
      <p>
        Começa em {formatDay(plan.startsOn)}
        {daily && (
          <>
            , com <b>{daily}</b> por dia
          </>
        )}
        .
      </p>
    );
  }
  const chaptersDone = bible?.today.filter((c) => c.done).length ?? 0;
  const moments = plan.bibleTimeline ? [...new Set(bible?.today.map(momentOf))] : [];
  const all = bible && bible.done === bible.total;
  const rest = bible?.rest ?? books?.rest;
  return (
    <div className="plan-today">
      {rest && <p className="hint">Hoje é seu dia de descanso. Se quiser ler mesmo assim, pode adiantar.</p>}
      {passages && passages.total > 0 && !(rest && brief && !passages.today.length) && (
        <div>
          <Passages today={passages.today} next={brief ? [] : passages.next} />
          <ReadHere planId={plan.id} items={passages.today} />
        </div>
      )}
      {!passages && bible && bible.total > 0 && !(rest && brief && !bible.today.length) && (
        <div>
          <h3>
            Bíblia{" "}
            <small>
              {all ? "tudo lido" : bible.today.length ? `${chaptersDone} de ${bible.today.length} hoje` : ""}
            </small>
          </h3>
          {moments.length > 0 && <p>{moments.join(" · ")}</p>}
          {bible.today.length > 0 && <p className="hint">Sua família e seus amigos veem os capítulos marcados hoje.</p>}
          {bible.today.length > 0 && <ChapterChips chapters={bible.today} label="Capítulos de hoje" />}
          <ReadHere planId={plan.id} items={bible.today} />
          {!brief && bible.next.length > 0 && (bible.rest || chaptersDone === bible.today.length) && (
            <>
              <p className="hint">Quer adiantar?</p>
              <ChapterChips chapters={bible.next.map((c) => ({ ...c, done: false }))} label="Próximos capítulos" />
            </>
          )}
        </div>
      )}
      {books &&
        books.portions.map(({ book, from, to, done }) => (
          <div key={book.id} className="portion">
            <Portion book={book} />
            <div>
              <b>{book.title}</b>
              <small>
                {done
                  ? book.doneOn
                    ? "Livro terminado hoje"
                    : "Páginas de hoje lidas"
                  : to >= book.pages
                    ? `Leia ${pagesOf(to - from)}, até o fim`
                    : `Leia ${pagesOf(to - from)}, até a página ${to}`}
              </small>
              {!book.doneOn && <PageSheet book={book} goal={to} />}
            </div>
          </div>
        ))}
    </div>
  );
}

type Item = PlanView["items"][number];

const Portion = ({ book }: { book: Item }) => {
  const cover = <Cover title={book.title} author={book.author} url={book.coverUrl} />;
  return book.bookId ? (
    <Link href={`/livro/${book.bookId}`} aria-label={book.title}>
      {cover}
    </Link>
  ) : (
    cover
  );
};

const PageSheet = ({ book, goal }: { book: Item; goal: number }) => (
  <Sheet title={book.title} trigger={book.page ? `Parei na página ${book.page}` : "Anotar a página"} triggerClass="button quiet small">
    <PageForms book={book} goal={goal} />
  </Sheet>
);

/** Anotar onde parou, ou dizer que terminou. */
export const PageForms = ({ book, goal }: { book: Item; goal?: number }) => (
  <>
    <ActionForm action={setPlanPage} submit="Salvar a página" hidden={{ itemId: book.id }}>
      <label>
        Em que página você parou?
        <input name="page" type="number" inputMode="numeric" min={0} max={9999} required defaultValue={goal ?? (book.page || undefined)} />
      </label>
    </ActionForm>
    <ActionForm action={finishPlanBook} submit="Terminei o livro" tone="quiet" hidden={{ itemId: book.id }} />
  </>
);

const hasToday = (p: PlanView) =>
  p.today >= p.startsOn && ((p.passages ? p.passages.today.length : p.bible?.today.length) || p.books?.portions.length);

const waitingFor = (p: PlanView) =>
  p.today < p.startsOn
    ? `Começa ${p.startsOn === addDays(p.today, 1) ? "amanhã" : `em ${formatDay(p.startsOn)}`}`
    : p.bible?.rest || p.books?.rest
      ? "Hoje é seu dia de descanso"
      : "Nada para ler hoje";

/** O que falta ler hoje em um plano, em poucas palavras. */
function leftToday(p: PlanView) {
  const chapters = p.passages ? 0 : (p.bible?.today.filter((c) => !c.done).length ?? 0);
  const passages = p.passages?.today.filter((x) => !x.done).length ?? 0;
  const pages = p.books?.portions.filter((x) => !x.done).reduce((sum, { book, from, to }) => sum + to - (book.pageOn === p.today ? Math.max(from, book.page) : from), 0) ?? 0;
  const left = [chapters > 0 && `${chapters} ${chapters === 1 ? "capítulo" : "capítulos"}`, passages > 0 && `${passages} ${passages === 1 ? "trecho" : "trechos"} da Bíblia`, pages > 0 && pagesOf(pages)].filter(Boolean);
  return left.length ? `Hoje: ${left.join(" e ")}` : "✓ Leitura de hoje feita";
}

/** Na tela inicial, todos os planos em andamento. Cada um é uma linha, que abre com a leitura de hoje. */
export function PlansToday({ plans }: { plans: PlanView[] }) {
  const active = plans.filter((p) => hasToday(p) || !isOver(p));
  if (!active.length) return null;
  return (
    <section className="card plan-folds">
      <h2>{active.length === 1 ? "Seu plano" : "Seus planos"}</h2>
      {[...active.filter(hasToday), ...active.filter((p) => !hasToday(p))].map((p) => (
        <details key={p.id}>
          <summary>
            <span>
              <b>{p.name}</b>
              <small>{hasToday(p) ? leftToday(p) : waitingFor(p)}</small>
            </span>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M5 9l7 7 7-7" />
            </svg>
          </summary>
          <div>
            {/* Em dia de descanso a linha já diz tudo. */}
            {(hasToday(p) || p.today < p.startsOn) && <PlanToday plan={p} brief />}
            <progress value={(p.books?.read ?? 0) + (p.bible?.done ?? 0)} max={(p.books?.total ?? 0) + (p.bible?.total ?? 0) || 1} aria-label={`Quanto de ${p.name} já foi`} />
            <Link href={`/planos/${p.id}`} className="button quiet small">
              Abrir o plano
            </Link>
          </div>
        </details>
      ))}
    </section>
  );
}
