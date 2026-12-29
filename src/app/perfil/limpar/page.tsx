import { ClearForm } from "@/components/clear-form";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { CLEAR_PARTS, getClearable } from "@/lib/clear-history";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

/** Apaga o histórico de leitura da própria conta, sem mexer na estante. */
export default async function Limpar() {
  const user = await requireUser("/perfil/limpar");
  const [tudo, hoje, bible] = await Promise.all([getClearable(getDb(), user.id), getClearable(getDb(), user.id, { onlyToday: true }), showsBible(getDb(), user.id)]);
  const parts = CLEAR_PARTS.filter((p) => p.id !== "biblia" || bible || tudo.some((i) => i.part === "biblia"));
  return (
    <Screen block back="/perfil" title="Limpar histórico de leitura" tagline="Marque só o que você quer apagar">
      <section className="card">
        <ClearForm parts={parts} tudo={tudo} hoje={hoje} />
      </section>
    </Screen>
  );
}
