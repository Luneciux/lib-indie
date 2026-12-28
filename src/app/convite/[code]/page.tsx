import Link from "next/link";
import { acceptInvite, compareInvite } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { WithoutBooks } from "@/components/without-books";
import { getDb, isConfigured } from "@/db";
import { getFamilies, getInvite, getMyHouse } from "@/lib/library";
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

  // Quem já tem família compara as duas antes de entrar.
  const mine = user && invite.familyId && !invite.viewer ? await getFamilies(getDb(), user.id) : [];
  const others = mine.some((f) => f.id === invite.familyId) ? [] : mine;

  const home = user && (await getMyHouse(getDb(), user.id));

  return (
    <main className="welcome">
      <h1>
        {invite.viewer
          ? `${invite.fromName} chamou você para ver a família ${invite.familyName}`
          : invite.familyName
          ? `${invite.fromName} chamou você para a família ${invite.familyName}`
          : `${invite.fromName} quer ser seu amigo na estante`}
      </h1>
      <p>
        {invite.viewer
          ? "Você vai ver os livros, as notas e o que cada um quer ler, sem entrar na família. Ela não passa a ver os seus livros."
          : invite.familyName
          ? "Vocês vão ver a mesma estante, com os livros de todos e com quem está cada um."
          : "Vocês vão ver os livros um do outro e poder emprestar pela conta."}
      </p>
      {others.length > 0 && (
        <>
          <p>
            Você já tem a família {others.map((f) => f.name).join(" e ")}. Dá para juntar as duas em uma só, sem repetir casa, pessoa
            nem livro.
          </p>
          <ActionForm action={compareInvite} submit="Comparar e juntar" pendingLabel="Comparando…" hidden={{ code }} />
        </>
      )}
      {user ? (
        <ActionForm
          action={acceptInvite}
          submit={invite.viewer ? "Ver a família" : !home ? "Criar a minha casa e entrar" : others.length ? "Ficar nas duas" : "Aceitar convite"}
          tone={others.length ? "quiet" : "main"}
          pendingLabel="Entrando…"
          hidden={{ code, ...(invite.viewer && { viewer: "on" }) }}
        >
          {!home && !invite.viewer && (
            <>
              <label>
                Nome da sua casa
                <input name="name" required maxLength={80} defaultValue={`Casa de ${user.name.split(" ")[0]}`} autoComplete="off" />
              </label>
              <label>
                Endereço <i>opcional</i>
                <input name="address" maxLength={300} autoComplete="street-address" />
              </label>
            </>
          )}
          {home && invite.familyId && !invite.viewer && <WithoutBooks />}
        </ActionForm>
      ) : (
        <Link href={`/entrar?next=${encodeURIComponent(`/convite/${code}`)}`} className="button main">
          Entrar para aceitar
        </Link>
      )}
      {!user && invite.familyId && !invite.viewer && <p>Depois de entrar, você só dá um nome para a sua casa. Os livros podem vir depois.</p>}
    </main>
  );
}
