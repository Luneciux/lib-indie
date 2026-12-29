import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { cancelFamilyRequest, cancelHouseRequest, setSolo } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { HouseForm } from "@/components/house-form";
import { JoinForm } from "@/components/join-form";
import { Mark } from "@/components/mark";
import { Notices } from "@/components/notices";
import { getDb } from "@/db";
import { getHousehold, getNotices } from "@/lib/library";
import { safePath } from "@/lib/safe-path";
import { requireUser } from "@/lib/session";
import { getMyAsks, getSetup } from "@/lib/setup";

type Props = { searchParams: Promise<{ next?: string | string[]; passo?: string | string[] }> };

const Icon = ({ d }: { d: string }) => (
  <i aria-hidden>
    <svg viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  </i>
);
const Way = ({ title, text }: { title: string; text: string }) => (
  <span>
    <b>{title}</b>
    <small>{text}</small>
  </span>
);

/** Primeiro passo de quem entra no app: entrar em uma família, criar a casa ou usar só como catálogo. */
export default async function Casa({ searchParams }: Props) {
  const user = await requireUser("/casa");
  const db = getDb();
  const { next, passo } = await searchParams;
  const target = safePath(typeof next === "string" ? next : undefined);
  const setup = await getSetup(db, user.id);
  if (setup.hasHouse) redirect(target);
  const [{ houses, members, families }, notices, asks] = await Promise.all([getHousehold(db, user.id), getNotices(db, user.id), getMyAsks(db, user.id)]);
  // Casa onde já mora alguém com conta depende do responsável por ela, então não entra na lista.
  const free = houses.filter((h) => !members.some((m) => m.houseId === h.id));
  const first = user.name.split(" ")[0];
  const to = (step?: string) => {
    const query = new URLSearchParams({ ...(step && { passo: step }), ...(target !== "/" && { next: target }) }).toString();
    return query ? `/casa?${query}` : "/casa";
  };

  const invites = <Notices notices={{ ...notices, friends: [], requests: [], asks: [] }} />;
  const invited = notices.houses.length + notices.families.length > 0;
  const waiting = (asks.houseOwner !== null || asks.families.length > 0) && (
    <section className="card waiting">
      <h2>Esperando resposta</h2>
      <ul className="people">
        {asks.houseOwner !== null && (
          <li>
            <span className="who">
              {asks.houseOwner}
              <small>Você pediu para morar na casa</small>
            </span>
            <ActionForm action={cancelHouseRequest} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" />
          </li>
        )}
        {asks.families.map((a) => (
          <li key={a.id}>
            <span className="who">
              {a.name}
              <small>Você pediu para entrar na família</small>
            </span>
            <ActionForm action={cancelFamilyRequest} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" hidden={{ toId: a.id }} />
          </li>
        ))}
      </ul>
      <p className="hint">O pedido apareceu no sino de quem você escolheu. {setup.solo ? "Continue usando o app enquanto isso." : "Enquanto isso, dá para começar pelo seu catálogo."}</p>
    </section>
  );

  const page = (title: string, content: ReactNode, back: string | null) => (
    <main className="welcome start">
      <span className="mark">
        <Mark />
      </span>
      <h1>{title}</h1>
      {content}
      {back && (
        <Link href={back} className="link">
          Voltar
        </Link>
      )}
    </main>
  );

  // Quem já entrou em uma família só precisa dizer onde mora.
  if (setup.hasFamily || passo === "casa")
    return page(
      setup.hasFamily ? "Falta a sua casa" : "A sua casa",
      <>
        {setup.hasFamily && notices.houses.length > 0 && <Notices notices={{ ...notices, families: [], friends: [], requests: [], asks: [] }} />}
        <p>
          {setup.hasFamily
            ? `Você está na família ${families.map((f) => f.name).join(" e ")}. É na casa que ficam os seus livros. O endereço ajuda a buscar um livro, e só a família vê.`
            : "É onde ficam os seus livros. Depois você cria a família e chama quem quiser. O endereço, só a família vê."}
        </p>
        {setup.hasFamily && houses.length > free.length && (
          <p>Mora com alguém que já usa o app? Cadastre a sua assim mesmo e depois peça para entrar na casa dessa pessoa, em Família.</p>
        )}
        <HouseForm houses={free.map(({ id, name }) => ({ id, name }))} suggestion={`Casa de ${first}`} next={target} />
      </>,
      setup.hasFamily ? null : to(),
    );

  if (passo === "familia")
    return page(
      "Entrar na sua família",
      <>
        {invites}
        {waiting}
        <JoinForm />
      </>,
      to(),
    );

  return page(
    setup.solo ? "Dividir a estante" : `Oi, ${first}! Como você vai usar a estante?`,
    <>
      {invited && <p>Você já tem um convite.</p>}
      {invites}
      {waiting}
      <ul className="ways">
        <li>
          <Link href={to("familia")}>
            <Icon d="M12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M12 8v4M5.5 16v-4h13v4" />
            <Way title="Minha família já está aqui" text="Entre com um link, ou peça para alguém que já usa o app" />
          </Link>
        </li>
        <li>
          <Link href={to("casa")}>
            <Icon d="M4 11l8-7 8 7M6 9.5V20h12V9.5" />
            <Way title="Quero criar a minha casa" text="Você começa a estante e chama a família depois" />
          </Link>
        </li>
        {!setup.solo && (
          <li>
            <ActionForm action={setSolo} submit="Começar o catálogo" pendingLabel="Abrindo…" hidden={{ solo: "on", next: target.startsWith("/familia") ? "/" : target }}>
              <Icon d="M5 4v16M10 4v16M14.5 5l4 15" />
              <Way title="Só quero o meu catálogo" text="Seus livros, listas e leituras, sem casa nem família" />
            </ActionForm>
          </li>
        )}
      </ul>
      {!setup.solo && <p className="hint">Dá para mudar depois, sem perder nenhum livro.</p>}
    </>,
    setup.solo ? "/" : null,
  );
}
