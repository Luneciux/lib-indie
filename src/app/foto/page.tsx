import { Screen } from "@/components/screen";
import { ShelfScanner } from "@/components/shelf-scanner";
import { getDb } from "@/db";
import { getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { titleKey } from "@/lib/title";

export default async function Foto() {
  const user = await requireUser("/foto");
  const books = await getShelf(getDb(), user.id);
  return (
    <Screen title="Foto da estante" back="/adicionar">
      <ShelfScanner ownedKeys={books.filter((b) => b.ownerId === user.id).map((b) => titleKey(b.title))} />
    </Screen>
  );
}
