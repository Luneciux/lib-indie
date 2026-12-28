import { Screen } from "@/components/screen";
import { ShelfImporter } from "@/components/shelf-importer";
import { getDb } from "@/db";
import { aiEnabled } from "@/lib/ai";
import { pausedUntil } from "@/lib/ai-pause";
import { getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { titleKey } from "@/lib/title";

export default async function Foto() {
  const user = await requireUser("/foto");
  const ai = aiEnabled();
  const [books, paused] = await Promise.all([getShelf(getDb(), user.id), ai ? pausedUntil(getDb(), ["texto"]) : null]);
  return (
    <Screen block title="Foto da estante" back="/adicionar">
      <ShelfImporter ai={ai} paused={paused?.toISOString() ?? null} ownedKeys={books.filter((b) => b.ownerId === user.id).map((b) => titleKey(b.title))} />
    </Screen>
  );
}
