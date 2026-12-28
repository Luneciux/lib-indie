import { Screen } from "@/components/screen";
import { ShelfImporter } from "@/components/shelf-importer";
import { getDb } from "@/db";
import { aiEnabled } from "@/lib/ai";
import { getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { titleKey } from "@/lib/title";

export default async function Foto() {
  const user = await requireUser("/foto");
  const books = await getShelf(getDb(), user.id);
  return (
    <Screen block title="Foto da estante" back="/adicionar">
      <ShelfImporter ai={aiEnabled()} ownedKeys={books.filter((b) => b.ownerId === user.id).map((b) => titleKey(b.title))} />
    </Screen>
  );
}
