import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { copyPlan } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { getDb, isConfigured } from "@/db";
import { today } from "@/lib/dates";
import { daysText } from "@/lib/plan-days";
import { planKind } from "@/lib/plan-kind";
import { getSharedPlan } from "@/lib/roadmaps";
import { currentUser } from "@/lib/session";

type Props = { params: Promise<{ code: string }> };

const load = cache(async (code: string) => (isConfigured() ? getSharedPlan(getDb(), code) : null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const plan = await load((await params).code);
  const robots = { index: false };
  if (!plan) return { title: "Link desligado", robots };
  const title = `${plan.name}, o plano de leitura de ${plan.from}`;
  const description = "Veja o que tem para ler e copie o plano para você.";
  return { title, description, robots, openGraph: { title, description } };
}

/** Um plano que alguém compartilhou, para ver sem conta e copiar com uma. */
export default async function PlanoCompartilhado({ params }: Props) {
  const { code } = await params;
  const [plan, user] = await Promise.all([load(code), currentUser()]);
  if (!plan)
    return (
      <main className="welcome">
        <h1>Este link não funciona mais</h1>
        <p>Quem mandou desligou o link ou apagou o plano. Peça outro para a pessoa.</p>
        <Link href="/" className="button main">
          Conhecer o app
        </Link>
      </main>
    );
  const kind = planKind({ ...plan, pace: plan.bibleBooks.length ? null : plan.pace });
  return (
    <main className="welcome shared">
      <div className="from plan-from">
        <Avatar name={plan.from} image={plan.image} />
        <span>Plano de leitura de {plan.from}</span>
      </div>
      <h1>{plan.name}</h1>
      <section className="card">
        {plan.bibleBooks.length > 0 && (
          <>
            <h2>{kind.title}</h2>
            {kind.text && <p>{kind.text}</p>}
          </>
        )}
        <p>
          {[plan.items.length > 0 && `${plan.items.length} ${plan.items.length === 1 ? "livro" : "livros"}`, `${plan.days} ${plan.days === 1 ? "dia" : "dias"} de plano`, daysText(plan.weekdays).toLowerCase()].filter(Boolean).join(" · ")}
        </p>
        {user?.id === plan.userId ? (
          <>
            <p className="hint">Este plano é seu. Quem abrir o link vê um botão para copiar aqui.</p>
            <Link href={`/planos/${plan.id}`} className="button quiet">
              Voltar ao plano
            </Link>
          </>
        ) : user ? (
          <ActionForm action={copyPlan} submit="Copiar para mim" pendingLabel="Copiando…" hidden={{ code }}>
            <label>
              Quando você começa?
              <input type="date" name="startsOn" defaultValue={today()} required />
            </label>
          </ActionForm>
        ) : (
          <>
            <Link href={`/entrar?next=${encodeURIComponent(`/plano/${code}`)}`} className="button main">
              Entrar para copiar
            </Link>
            <p className="hint">É de graça. Depois de entrar, você volta para cá.</p>
          </>
        )}
      </section>
      {plan.items.length > 0 && (
        <section className="card">
          <h2>Os livros</h2>
          <ol className="shared-books">
            {plan.items.map((b) => (
              <li key={b.id}>
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
                <span>
                  <b>{b.title}</b>
                  {b.author && <small>{b.author}</small>}
                  {b.pages && <small>Cerca de {b.pages} páginas</small>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
