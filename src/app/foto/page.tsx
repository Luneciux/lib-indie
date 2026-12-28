import { Screen } from "@/components/screen";
import { ShelfImporter } from "@/components/shelf-importer";
import { getDb } from "@/db";
import { shelfAiEnabled } from "@/lib/ai";
import { pausedUntil } from "@/lib/ai-pause";
import { getHomeBooks } from "@/lib/copies";
import { requireUser } from "@/lib/session";

export default async function Foto() {
  const user = await requireUser("/foto");
  const ai = shelfAiEnabled();
  const [owned, paused] = await Promise.all([getHomeBooks(getDb(), user.id), ai ? pausedUntil(getDb(), ["texto"]) : null]);
  return (
    <Screen block title="Foto da estante" back="/adicionar">
      <ShelfImporter ai={ai} paused={paused?.toISOString() ?? null} owned={owned} />
    </Screen>
  );
}
