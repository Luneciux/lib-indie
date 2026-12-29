import Link from "next/link";
import { saveLovedBooks } from "@/app/actions";
import { ActionForm } from "./action-form";

const never = async () => {
  "use server";
  return saveLovedBooks([]);
};

/** Para quem respondeu o perfil de leitor antes de existir a etapa das capas. */
export const LovedInvite = () => (
  <section className="card notice">
    <h2>Quais livros você ama?</h2>
    <p className="hint">Toque nas capas de que você gosta, e as sugestões ficam mais com a sua cara. As suas outras respostas continuam.</p>
    <div className="answers">
      <ActionForm action={never} submit="Agora não" pendingLabel="Um instante…" tone="quiet" />
      <Link href="/leitor?so=livros" className="button main">
        Escolher livros
      </Link>
    </div>
  </section>
);
