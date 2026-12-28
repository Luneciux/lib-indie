import { redirect } from "next/navigation";
import { HouseForm } from "@/components/house-form";
import { getDb } from "@/db";
import { getHousehold, getMyHouse } from "@/lib/library";
import { safePath } from "@/lib/safe-path";
import { requireUser } from "@/lib/session";

type Props = { searchParams: Promise<{ next?: string | string[] }> };

/** Primeiro passo de quem entra no app. */
export default async function Casa({ searchParams }: Props) {
  const user = await requireUser("/casa");
  const { next } = await searchParams;
  const target = safePath(typeof next === "string" ? next : undefined);
  if (await getMyHouse(getDb(), user.id)) redirect(target);
  const { houses } = await getHousehold(getDb(), user.id);

  return (
    <main className="welcome">
      <span className="mark">estante</span>
      <h1>Primeiro, a sua casa</h1>
      <p>É onde ficam os seus livros. O endereço ajuda a família a buscar um livro, e só ela vê.</p>
      <HouseForm
        houses={houses.map(({ id, name }) => ({ id, name }))}
        suggestion={`Casa de ${user.name.split(" ")[0]}`}
        next={target}
      />
    </main>
  );
}
