import Link from "next/link";
import { redirect } from "next/navigation";
import { Mark } from "@/components/mark";
import { Orbit } from "@/components/orbit";
import { SignIn } from "@/components/sign-in";
import { isConfigured } from "@/db";
import { googleEnabled } from "@/lib/auth";
import { safePath } from "@/lib/safe-path";
import { currentUser } from "@/lib/session";

type Props = { searchParams: Promise<{ next?: string | string[]; erro?: string | string[]; criar?: string | string[] }> };

export default async function Entrar({ searchParams }: Props) {
  const { next, erro, criar } = await searchParams;
  const target = safePath(typeof next === "string" ? next : undefined);
  if (await currentUser()) redirect(target);

  return (
    <main className="welcome">
      <Link href="/" className="mark">
        <Mark />
      </Link>
      {criar ? (
        <>
          <h1>Crie a sua conta</h1>
          <p>Leva um minuto. Depois você volta para o plano de leitura.</p>
        </>
      ) : (
        <>
          <Orbit />
          <h1>Cada livro seu, e com quem ele está</h1>
          <p>Monte sua estante no celular, empreste para amigos e família e saiba onde buscar quando precisar.</p>
        </>
      )}
      {isConfigured() ? (
        <SignIn google={googleEnabled()} next={target} googleFailed={erro === "google"} newcomer={Boolean(criar)} />
      ) : (
        <p className="card">O app está no ar, mas ainda falta ligar o banco de dados para criar contas.</p>
      )}
      <p className="hint">
        <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos</Link>
      </p>
    </main>
  );
}
