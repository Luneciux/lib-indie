import Link from "next/link";
import { Cover } from "@/components/cover";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { formatDay } from "@/lib/dates";
import { planKind } from "@/lib/plan-kind";
import { getRoadmaps, isOver } from "@/lib/roadmaps";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

export default async function Planos() {
  const user = await requireUser("/planos");
  const [plans, bible] = await Promise.all([getRoadmaps(getDb(), user.id), showsBible(getDb(), user.id)]);
  return (
    <Screen block back="/" title="Planos de leitura" tagline="Escolha o que quer ler e em que ritmo. O app diz quanto ler por dia.">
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
      <Link href="/planos/novo" className="button main">
        Novo plano
      </Link>
      {bible && (
        <Link href="/biblia" className="button quiet">
          Capítulos da Bíblia que já li
        </Link>
      )}
    </Screen>
  );
}
