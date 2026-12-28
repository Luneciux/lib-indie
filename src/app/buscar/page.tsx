import { Screen } from "@/components/screen";
import { Shelf } from "@/components/shelf";
import { getDb } from "@/db";
import { requireUser } from "@/lib/session";
import { getShelfItems } from "@/lib/shelf-items";

export default async function Buscar() {
  const user = await requireUser("/buscar");
  const { items, members, houses, lists } = await getShelfItems(getDb(), user.id);
  // A minha casa vem primeiro.
  const mine = members.find((m) => m.id === user.id)?.houseId;
  const homes = [...houses].sort((a, b) => Number(b.id === mine) - Number(a.id === mine));
  const named = (all: { id: string; name: string }[]) => all.map(({ id, name }) => ({ id, name }));
  // Onde os livros são de todos, o dono é a casa.
  const joint = houses.filter((h) => h.jointBooks);
  const owners = [...joint, ...members.filter((m) => !joint.some((h) => h.id === m.houseId))];
  return (
    <Screen block title="Buscar">
      <Shelf items={items} owners={named(owners)} houses={named(homes)} lists={named(lists)} />
    </Screen>
  );
}
