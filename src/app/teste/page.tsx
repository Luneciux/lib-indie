import Link from "next/link";
import { redirect } from "next/navigation";
import { endDemo, startDemo } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getDemo } from "@/lib/demo";
import { getMyHouse } from "@/lib/library";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Dados de teste" };

/** Cria e apaga dados inventados. Nenhum menu leva até aqui. */
export default async function Teste() {
  const user = await requireUser("/teste");
  if (!(await getMyHouse(getDb(), user.id))) redirect("/casa?next=/teste");
  const on = (await getDemo(getDb(), user.id)).length > 0;
  return (
    <Screen block title="Dados de teste" tagline="Pessoas, casas, famílias e livros inventados">
      <section className="card">
        {on ? (
          <>
            <h2>Estão ligados na sua conta</h2>
            <p>Tudo que é inventado tem “(teste)” no nome. Apagar tira as pessoas, as casas, as famílias e os livros de teste, e o que você fez com eles.</p>
            <Link href="/familia" className="button main">
              Ver as famílias
            </Link>
            <ActionForm action={endDemo} submit="Apagar os dados de teste" pendingLabel="Apagando…" tone="danger" />
          </>
        ) : (
          <>
            <h2>Encher a sua conta para testar</h2>
            <p>
              Entram duas famílias com você, quatro amigos e um pedido de amizade, 32 livros com avaliações, um empréstimo atrasado, um pedido de volta, filas,
              check-ins de leitura e uma disputa. Seus livros e a sua família de verdade não mudam.
            </p>
            <p className="hint">Só você acha essas pessoas na busca. Dá para apagar tudo por aqui depois.</p>
            <ActionForm action={startDemo} submit="Criar os dados de teste" pendingLabel="Criando…" />
          </>
        )}
      </section>
    </Screen>
  );
}
