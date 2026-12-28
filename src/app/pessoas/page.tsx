import Link from "next/link";
import { createFamily, leaveFamily, removeFriend } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { InviteButton } from "@/components/invite-button";
import { Screen } from "@/components/screen";
import { SignOut } from "@/components/sign-out";
import { getDb } from "@/db";
import { getFamily, getFriends } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Pessoas() {
  const user = await requireUser("/pessoas");
  const [family, friends] = await Promise.all([getFamily(getDb(), user.id), getFriends(getDb(), user.id)]);

  return (
    <Screen title="Pessoas">
      <section className="card">
        <h2>{family ? `Família ${family.name}` : "Modo família"}</h2>
        {family ? (
          <>
            <p>Todos veem a mesma estante, emprestam e dão baixa.</p>
            <ul className="people">
              {family.members.map((m) => (
                <li key={m.id}>
                  {m.name}
                  {m.id === user.id && " (você)"}
                </li>
              ))}
            </ul>
            <InviteButton kind="familia" label="Convidar para a família" />
            <details>
              <summary>Sair da família</summary>
              <p>Seus livros saem da estante da família e continuam só com você.</p>
              <ActionForm action={leaveFamily} submit="Sair da família" tone="danger" />
            </details>
          </>
        ) : (
          <>
            <p>Junte os livros da casa em uma estante só. Todos veem, emprestam e dão baixa.</p>
            <ActionForm action={createFamily} submit="Criar família">
              <label>
                Nome da família
                <input name="name" required maxLength={80} placeholder="Silva" />
              </label>
            </ActionForm>
          </>
        )}
      </section>

      <section className="card">
        <h2>Amigos</h2>
        <p>Amigos veem sua estante e quais livros estão livres, mas não com quem está cada um.</p>
        <ul className="people">
          {friends.map((f) => (
            <li key={f.id}>
              <Link href={`/amigo/${f.id}`}>{f.name}</Link>
              <details>
                <summary>Remover</summary>
                <ActionForm action={removeFriend} submit={`Remover ${f.name}`} tone="danger" hidden={{ friendId: f.id }} />
              </details>
            </li>
          ))}
        </ul>
        <InviteButton kind="amigo" label="Convidar um amigo" />
      </section>

      <p className="hint account">
        Você entrou como {user.email}. <SignOut />
      </p>
    </Screen>
  );
}
