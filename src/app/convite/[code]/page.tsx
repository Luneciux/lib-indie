import Link from "next/link";
import { acceptHouseLink, acceptInvite, compareInvite } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { SameHouse } from "@/components/same-house";
import { WithoutBooks } from "@/components/without-books";
import { getDb, isConfigured } from "@/db";
import { getFamilies, getInvite, getMyHouse } from "@/lib/library";
import { savedIn } from "@/lib/merge";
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
  const mine = user && invite.familyId ? await getFamilies(getDb(), user.id) : [];
  const others = mine.some((f) => f.id === invite.familyId) ? [] : mine;

  const home = user && (await getMyHouse(getDb(), user.id));

  if (invite.houseId) {
    const saved = user ? await savedIn(getDb(), invite.houseId) : [];
    return (
      <main className="welcome">
        <h1>
          {invite.fromName} disse que vocês moram juntos em {invite.houseName}
        </h1>
        <p>Você entra direto na casa e na família dela. {invite.jointBooks ? "Nesta casa os livros são de todos que moram nela, e os seus também passam a ser." : "Os livros continuam sendo de cada um."}</p>
        {!user ? (
          <>
            <Link href={`/entrar?next=${encodeURIComponent(`/convite/${code}`)}`} className="button main">
              Entrar para aceitar
            </Link>
            <p>Só precisa da sua conta. A casa e a família já estão prontas.</p>
          </>
        ) : home?.id === invite.houseId ? (
          <Link href="/familia" className="button main">
            {invite.fromId === user.id ? "Este convite é seu. Voltar" : "Você já mora aqui. Ver a família"}
          </Link>
        ) : (
          <ActionForm action={acceptHouseLink} submit={`Entrar em ${invite.houseName}`} pendingLabel="Entrando…" hidden={{ code }}>
            {saved.length > 0 && (
              <label>
                Você já aparece lá?
                <select name="me" defaultValue="">
                  <option value="">Não apareço ainda</option>
                  {saved.map((p) => (
                    <option key={p.id} value={p.id}>
                      Sou {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {home && <SameHouse name={home.name} />}
          </ActionForm>
        )}
      </main>
    );
  }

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
          submit={!home && invite.familyId ? "Criar a minha casa e entrar" : others.length ? "Ficar nas duas" : "Aceitar convite"}
          tone={others.length ? "quiet" : "main"}
          pendingLabel="Entrando…"
          hidden={{ code }}
        >
          {!home && invite.familyId && (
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
          {home && invite.familyId && <WithoutBooks />}
        </ActionForm>
      ) : (
        <Link href={`/entrar?next=${encodeURIComponent(`/convite/${code}`)}`} className="button main">
          Entrar para aceitar
        </Link>
      )}
      {!user && invite.familyId && <p>Depois de entrar, você só dá um nome para a sua casa. Os livros podem vir depois.</p>}
    </main>
  );
}
