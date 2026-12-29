import { ClearForm } from "@/components/clear-form";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { CLEAR_PARTS, getClearable } from "@/lib/clear-history";
import { requireUser } from "@/lib/session";

/** Apaga o histórico de leitura da própria conta, sem mexer na estante. */
export default async function Limpar() {
  const user = await requireUser("/perfil/limpar");
  const [tudo, hoje] = await Promise.all([getClearable(getDb(), user.id), getClearable(getDb(), user.id, { onlyToday: true })]);
  return (
    <Screen block back="/perfil" title="Limpar histórico de leitura" tagline="Marque só o que você quer apagar">
      <section className="card">
        <ClearForm parts={CLEAR_PARTS} tudo={tudo} hoje={hoje} />
      </section>
    </Screen>
  );
}
