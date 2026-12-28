import Link from "next/link";
import { MergeForm } from "@/components/merge-form";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { compareFamilies } from "@/lib/merge";
import { requireUser } from "@/lib/session";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Compara duas famílias lado a lado antes de juntar. */
export default async function Juntar({ searchParams }: Props) {
  const params = await searchParams;
  const text = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const invite = text("convite");
  const query = invite ? `convite=${invite}` : `para=${text("para")}`;
  const user = await requireUser(`/familia/juntar?${query}&de=${text("de")}`);
  const target = invite ? { inviteId: invite } : { familyId: text("para") };
  const plan = await compareFamilies(getDb(), user.id, target, text("de") || undefined);

  if (!plan)
    return (
      <Screen block back="/familia" title="Nada para juntar" tagline="O convite foi cancelado, ou você não está nas duas famílias.">
        <Link href="/familia" className="button main">
          Voltar para a família
        </Link>
      </Screen>
    );
  return (
    <Screen block back="/avisos" title="Juntar as famílias" tagline={`${plan.from.name} entra em ${plan.to.name}. Confira o que muda antes de confirmar.`}>
      {plan.choices.length > 1 && (
        <nav className="chips families" aria-label="Qual família sua entra">
          {plan.choices.map((f) => (
            <Link key={f.id} href={`/familia/juntar?${query}&de=${f.id}`} aria-current={f.id === plan.from.id ? "page" : undefined}>
              {f.name}
            </Link>
          ))}
        </nav>
      )}
      <MergeForm key={plan.from.id} plan={plan} target={target} />
      <Link href={invite ? "/avisos" : "/familia"} className="button quiet">
        {invite ? "Decidir depois" : "Deixar as duas separadas"}
      </Link>
    </Screen>
  );
}
