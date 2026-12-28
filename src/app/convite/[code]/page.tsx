import Link from "next/link";
import { acceptInvite } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { getDb, isConfigured } from "@/db";
import { getInvite } from "@/lib/library";
import { currentUser } from "@/lib/session";

export const metadata = { title: "Convite para a estante", robots: { index: false } };

export default async function Convite({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [user, invite] = await Promise.all([currentUser(), isConfigured() ? getInvite(getDb(), code) : null]);

  if (!invite)
    return (
      <main className="welcome">
        <h1>Este convite não vale mais</h1>
        <p>Ele venceu ou já foi usado. Peça um link novo para quem convidou você.</p>
        <Link href="/" className="button main">
          Ir para a minha estante
        </Link>
      </main>
    );

  return (
    <main className="welcome">
      <h1>
        {invite.familyName
          ? `${invite.fromName} chamou você para a família ${invite.familyName}`
          : `${invite.fromName} quer ser seu amigo na estante`}
      </h1>
      <p>
        {invite.familyName
          ? "Vocês vão ver a mesma estante, com os livros de todos e com quem está cada um."
          : "Vocês vão ver os livros um do outro e poder emprestar pela conta."}
      </p>
      {user ? (
        <ActionForm action={acceptInvite} submit="Aceitar convite" pendingLabel="Entrando…" hidden={{ code }} />
      ) : (
        <Link href={`/entrar?next=${encodeURIComponent(`/convite/${code}`)}`} className="button main">
          Entrar para aceitar
        </Link>
      )}
    </main>
  );
}
