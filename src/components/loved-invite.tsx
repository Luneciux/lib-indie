import Link from "next/link";
import { saveDuels, saveLovedBooks } from "@/app/actions";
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

const noDuels = async () => {
  "use server";
  return saveDuels([]);
};

/** Para quem já tinha perfil de leitor antes dos duelos de capas. */
export const DuelInvite = () => (
  <section className="card notice">
    <h2>Qual você abriria primeiro?</h2>
    <p className="hint">Oito duelos de livros, um toque em cada. No fim, o seu perfil de leitor ganha muito mais detalhes.</p>
    <div className="answers">
      <ActionForm action={noDuels} submit="Agora não" pendingLabel="Um instante…" tone="quiet" />
      <Link href="/leitor?so=duelos" className="button main">
        Jogar
      </Link>
    </div>
  </section>
);
