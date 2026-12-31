import { Screen } from "@/components/screen";
import { ShelfImporter } from "@/components/shelf-importer";
import { getDb } from "@/db";
import { getHomeBooks } from "@/lib/copies";
import { requireUser } from "@/lib/session";

export default async function Foto() {
  const user = await requireUser("/foto");
  const owned = await getHomeBooks(getDb(), user.id);
  return (
    <Screen block title="Foto da estante" back="/adicionar">
      <ShelfImporter owned={owned} />
    </Screen>
  );
}
