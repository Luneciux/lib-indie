import { Screen } from "@/components/screen";
import { Shelf } from "@/components/shelf";
import { getDb } from "@/db";
import { requireUser } from "@/lib/session";
import { getShelfItems } from "@/lib/shelf-items";

export default async function Buscar() {
  const user = await requireUser("/buscar");
  const { items, members, houses, lists } = await getShelfItems(getDb(), user.id);
  const named = (all: { id: string; name: string }[]) => all.map(({ id, name }) => ({ id, name }));
  return (
    <Screen tone="sky" title="Buscar">
      <Shelf items={items} owners={named(members)} houses={named(houses)} lists={named(lists)} />
    </Screen>
  );
}
