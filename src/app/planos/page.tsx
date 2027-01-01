import Link from "next/link";
import { Cover } from "@/components/cover";
import { MiniTrail } from "@/components/mini-trail";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { SendOpenPlans } from "@/components/open-plan";
import { appUrl } from "@/lib/auth";
import { CLASSIC } from "@/lib/ready-plans";
import { getDb } from "@/db";
import { formatDay } from "@/lib/dates";
import { getGoals, goalText } from "@/lib/goals";
import { planKind } from "@/lib/plan-kind";
import { getRoadmaps, isOver } from "@/lib/roadmaps";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

export default async function Planos() {
  const user = await requireUser("/planos");
  const [plans, bible, goals] = await Promise.all([getRoadmaps(getDb(), user.id), showsBible(getDb(), user.id), getGoals(getDb(), user.id)]);
  /** Em que planos em andamento o livro da meta também está. */
  const alsoIn = (bookId: string) => plans.filter((p) => !isOver(p) && p.items.some((b) => b.copies.includes(bookId))).map((p) => p.name);
  return (
    <Screen block back="/" title="Planos e metas" tagline="Aprenda um assunto, leia os seus livros ou um livro só. O app diz quanto ler por dia.">
      {plans.length > 0 && (
        <ul className="plans">
          {plans.map((p) => {
            const [done, total] = [(p.books?.read ?? 0) + (p.bible?.done ?? 0), (p.books?.total ?? 0) + (p.bible?.total ?? 0)];
            const kind = planKind(p);
            const started = p.today >= p.startsOn;
            return (
              <li key={p.id}>
                <Link href={`/planos/${p.id}`} className="card">
                  <span>
                    <b>{p.name}</b>
                    <span>{kind.title}</span>
                    {kind.text && <small>{kind.text}</small>}
                    <small>
                      {isOver(p)
                        ? "Terminado"
                        : [
                            !started && `Começa em ${formatDay(p.startsOn)}`,
                            p.books && `${p.books.done.length} de ${p.items.length} ${p.items.length === 1 ? "livro" : "livros"}`,
                            p.bible && `${p.bible.done.toLocaleString("pt-BR")} de ${p.bible.total.toLocaleString("pt-BR")} capítulos`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                    </small>
                  </span>
                  {p.books && (
                    <span className="fan" aria-hidden>
                      {[...p.books.schedule.map((s) => s.book), ...p.books.done].slice(0, 4).map((b) => (
                        <Cover key={b.id} title={b.title} author={b.author} url={b.coverUrl} />
                      ))}
                    </span>
                  )}
                  <progress className="thick" value={done} max={total || 1} aria-label={`Quanto de ${p.name} já foi`} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {goals.length > 0 && (
        <section className="group" id="livros">
          <h2>Um livro só</h2>
          <ul className="goal-list">
            {goals.map((g) => (
              <li key={g.bookId}>
                <Link href={`/leitura/meta/${g.bookId}`} className="card goal-top">
                  <Cover title={g.title} author={g.author} url={g.coverUrl} />
                  <div>
                    <b>{g.title}</b>
                    <progress max={g.perDay} value={Math.min(g.today, g.perDay)} aria-label="Meta de hoje" />
                    <small>{goalText(g)}</small>
                    {g.chapters > 0 && (
                      <>
                        <MiniTrail chapters={g.chapters} done={g.done} />
                        <small>
                          {g.done} de {g.chapters} capítulos lidos
                        </small>
                      </>
                    )}
                    {alsoIn(g.bookId).length > 0 && <small>Também no plano {alsoIn(g.bookId).join(" e ")}</small>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link href="/planos/novo" className="button main">
        Novo plano
      </Link>
      <Link href="/leitura/quiz" className="button quiet">
        Quiz dos livros que li
      </Link>
      {bible && (
        <Link href="/biblia" className="button quiet">
          Capítulos da Bíblia que já li
        </Link>
      )}
      {bible && (
        <Sheet title="Mandar um plano da Bíblia" trigger="Mandar um plano da Bíblia para alguém" triggerClass="button quiet">
          <SendOpenPlans plans={CLASSIC.map((p) => ({ name: p.name, about: p.about, url: `${appUrl()}/plano/${p.id}` }))} />
        </Sheet>
      )}
    </Screen>
  );
}
