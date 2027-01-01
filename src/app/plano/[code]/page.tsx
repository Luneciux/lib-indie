import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { copyPlan } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { StartOpenPlan } from "@/components/open-plan";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { getDb, isConfigured } from "@/db";
import { today } from "@/lib/dates";
import { daysText } from "@/lib/plan-days";
import { planKind } from "@/lib/plan-kind";
import { getOpenPlan, openPlan, TERMS } from "@/lib/plan-link";
import { getSharedPlan } from "@/lib/roadmaps";
import { currentUser } from "@/lib/session";

type Props = { params: Promise<{ code: string }> };

const load = cache(async (code: string) => (isConfigured() ? getSharedPlan(getDb(), code) : null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const robots = { index: false };
  const open = openPlan(code);
  if (open) return { title: `${open.name} da Bíblia`, description: open.about, robots, openGraph: { title: `${open.name} da Bíblia`, description: open.about } };
  const plan = await load(code);
  if (!plan) return { title: "Link desligado", robots };
  const title = `${plan.name}, o plano de leitura de ${plan.from}`;
  const description = "Veja o que tem para ler e copie o plano para você.";
  return { title, description, robots, openGraph: { title, description } };
}

const enter = (code: string) => `/entrar?criar=1&next=${encodeURIComponent(`/plano/${code}`)}`;

/** A Bíblia toda, para quem recebeu o link. Não depende do plano de ninguém. */
async function OpenPlan({ plan }: { plan: NonNullable<ReturnType<typeof openPlan>> }) {
  const user = await currentUser();
  const mine = user && (await getOpenPlan(getDb(), user.id, plan.id));
  return (
    <main className="welcome shared">
      <h1>{plan.name}</h1>
      <p>{plan.about}</p>
      <section className="card">
        {mine ? (
          <>
            <h2>Você já está neste plano</h2>
            <Link href={`/planos/${mine}`} className="button main">
              Abrir a leitura de hoje
            </Link>
          </>
        ) : user ? (
          <>
            <h2>Em quanto tempo?</h2>
            <StartOpenPlan code={plan.id} terms={TERMS} />
          </>
        ) : (
          <>
            <ol className="how">
              <li>Crie a sua conta, com e-mail e senha.</li>
              <li>Escolha em quanto tempo quer ler.</li>
              <li>Todo dia, o app mostra os capítulos. Dá para ler aqui mesmo e marcar.</li>
            </ol>
            <Link href={enter(plan.id)} className="button main">
              Criar conta e começar
            </Link>
            <p className="hint">É de graça. Se você já tem conta, dá para entrar na próxima tela.</p>
          </>
        )}
      </section>
    </main>
  );
}

/** Um plano que alguém compartilhou, para ver sem conta e copiar com uma. */
export default async function PlanoCompartilhado({ params }: Props) {
  const { code } = await params;
  const open = openPlan(code);
  if (open) return <OpenPlan plan={open} />;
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
            <Link href={enter(code)} className="button main">
              Criar conta e copiar
            </Link>
            <p className="hint">É de graça, e depois você volta para cá. Se já tem conta, dá para entrar na próxima tela.</p>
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
