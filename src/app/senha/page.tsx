import Link from "next/link";
import { Mark } from "@/components/mark";
import { NewPassword } from "@/components/new-password";

export const metadata = { title: "Senha nova", referrer: "no-referrer" as const, robots: { index: false } };

/** Para onde leva o link que quem cuida do app manda a quem esqueceu a senha. */
export default async function Senha({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const { codigo } = await searchParams;
  return (
    <main className="welcome">
      <Link href="/" className="mark">
        <Mark />
      </Link>
      <h1>Escolha uma senha nova</h1>
      {typeof codigo === "string" && codigo ? <NewPassword token={codigo} /> : <p className="card">Falta uma parte do link. Peça um novo para quem cuida do app.</p>}
    </main>
  );
}
