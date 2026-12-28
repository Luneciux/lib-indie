import Link from "next/link";
import { redirect } from "next/navigation";
import { Cover } from "@/components/cover";
import { SignIn } from "@/components/sign-in";
import { isConfigured } from "@/db";
import { googleEnabled } from "@/lib/auth";
import { openLibraryCover } from "@/lib/covers";
import { safePath } from "@/lib/safe-path";
import { currentUser } from "@/lib/session";

const ring = (title: string, author: string, cover: number, withWhom?: string) => ({
  title,
  author,
  url: openLibraryCover(cover),
  withWhom,
});

/** Enfeite da entrada: um livro no centro e os outros em volta, um deles emprestado. */
const RING = [
  ring("Torto Arado", "Itamar Vieira Junior", 12369648),
  ring("Vidas Secas", "Graciliano Ramos", 14618961),
  ring("Capitães da Areia", "Jorge Amado", 14832770),
  ring("A Hora da Estrela", "Clarice Lispector", 14565305, "com a Bia"),
  ring("Quarto de Despejo", "Carolina Maria de Jesus", 14510512),
  ring("O Pequeno Príncipe", "Antoine de Saint-Exupéry", 15096605),
  ring("Dom Casmurro", "Machado de Assis", 10558903),
  ring("Grande Sertão: Veredas", "João Guimarães Rosa", 13909068),
];

type Props = { searchParams: Promise<{ next?: string | string[]; erro?: string | string[] }> };

export default async function Entrar({ searchParams }: Props) {
  const { next, erro } = await searchParams;
  const target = safePath(typeof next === "string" ? next : undefined);
  if (await currentUser()) redirect(target);

  return (
    <main className="welcome">
      <span className="mark">estante</span>
      <div className="orbit" aria-hidden>
        <div className="halo">
          <Cover title={RING[0]!.title} author={RING[0]!.author} url={RING[0]!.url} />
        </div>
        {RING.slice(1).map((b) => (
          <span key={b.title} className={b.withWhom ? "away" : undefined}>
            <Cover title={b.title} author={b.author} url={b.url} />
            {b.withWhom && <i className="tag">{b.withWhom}</i>}
          </span>
        ))}
      </div>
      <h1>Cada livro seu, e com quem ele está</h1>
      <p>Monte sua estante no celular, empreste para amigos e família e saiba onde buscar quando precisar.</p>
      {isConfigured() ? (
        <SignIn google={googleEnabled()} next={target} googleFailed={erro === "google"} />
      ) : (
        <p className="card">O app está no ar, mas ainda falta ligar o banco de dados para criar contas.</p>
      )}
      <p className="hint">
        <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos</Link>
      </p>
    </main>
  );
}
