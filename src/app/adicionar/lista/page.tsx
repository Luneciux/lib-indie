import { Screen } from "@/components/screen";
import { TitleImporter } from "@/components/title-importer";
import { getDb } from "@/db";
import { getHomeBooks } from "@/lib/copies";
import { requireUser } from "@/lib/session";

export default async function ListaDeTitulos() {
  const user = await requireUser("/adicionar/lista");
  return (
    <Screen block title="Lista de títulos" tagline="O que você já tem não entra de novo" back="/adicionar">
      <TitleImporter owned={await getHomeBooks(getDb(), user.id)} />
    </Screen>
  );
}
