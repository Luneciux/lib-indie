import { ClearForm } from "@/components/clear-form";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { CLEAR_PARTS, countClearable } from "@/lib/clear-history";
import { requireUser } from "@/lib/session";

/** Apaga o histórico de leitura da própria conta, sem mexer na estante. */
export default async function Limpar() {
  const user = await requireUser("/perfil/limpar");
  return (
    <Screen block back="/perfil" title="Limpar histórico" tagline="Escolha o que apagar da sua conta">
      <ClearForm parts={CLEAR_PARTS} counts={await countClearable(getDb(), user.id)} />
    </Screen>
  );
}
