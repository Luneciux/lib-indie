import { redirect } from "next/navigation";
import { HouseForm } from "@/components/house-form";
import { Notices } from "@/components/notices";
import { getDb } from "@/db";
import { getHousehold, getMyHouse, getNotices } from "@/lib/library";
import { safePath } from "@/lib/safe-path";
import { requireUser } from "@/lib/session";

type Props = { searchParams: Promise<{ next?: string | string[] }> };

/** Primeiro passo de quem entra no app. */
export default async function Casa({ searchParams }: Props) {
  const user = await requireUser("/casa");
  const { next } = await searchParams;
  const target = safePath(typeof next === "string" ? next : undefined);
  if (await getMyHouse(getDb(), user.id)) redirect(target);
  const [{ houses, members }, notices] = await Promise.all([getHousehold(getDb(), user.id), getNotices(getDb(), user.id)]);
  // Casa onde já mora alguém com conta depende do responsável por ela, então não entra na lista.
  const free = houses.filter((h) => !members.some((m) => m.houseId === h.id));

  return (
    <main className="welcome">
      <span className="mark">estante</span>
      <h1>Primeiro, a sua casa</h1>
      {/* Quem foi chamado para morar em uma casa pronta não precisa criar outra. */}
      <Notices notices={{ ...notices, families: [], friends: [], requests: [] }} />
      <p>É onde ficam os seus livros. O endereço ajuda a família a buscar um livro, e só ela vê.</p>
      {houses.length > free.length && (
        <p>Mora com alguém que já usa o app? Cadastre a sua assim mesmo e depois peça para entrar na casa dessa pessoa, em Família.</p>
      )}
      <HouseForm
        houses={free.map(({ id, name }) => ({ id, name }))}
        suggestion={`Casa de ${user.name.split(" ")[0]}`}
        next={target}
      />
    </main>
  );
}
